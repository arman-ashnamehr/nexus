import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { decryptOAuthTransaction } from "@/lib/integrations/taskflow/oauth-transaction";
import { saveTaskFlowTokens } from "@/lib/integrations/taskflow/repository";

const TRANSACTION_COOKIE = "nexus_taskflow_oauth";

const DEFAULT_SCOPES = [
  "openid",
  "offline_access",
  "workspaces:read",
  "projects:read",
  "tasks:read",
];

function clearTransactionCookie(response: NextResponse) {
  response.cookies.set(TRANSACTION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/taskflow",
    maxAge: 0,
  });

  return response;
}

function failure(message: string, status = 400) {
  return clearTransactionCookie(
    NextResponse.json({ error: message }, { status }),
  );
}

function isValidState(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);

  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

function encodeBasicCredentials(
  clientId: string,
  clientSecret: string,
): string {
  const encodedClientId = new URLSearchParams([["value", clientId]])
    .toString()
    .slice("value=".length);

  const encodedClientSecret = new URLSearchParams([["value", clientSecret]])
    .toString()
    .slice("value=".length);

  return Buffer.from(`${encodedClientId}:${encodedClientSecret}`).toString(
    "base64",
  );
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  // Reject duplicate parameters to avoid ambiguous callback input.
  const codes = searchParams.getAll("code");
  const states = searchParams.getAll("state");
  const errors = searchParams.getAll("error");

  if (states.length !== 1 || codes.length > 1 || errors.length > 1) {
    return failure("Invalid OAuth callback parameters");
  }

  const cookie = request.cookies.get(TRANSACTION_COOKIE)?.value;

  if (!cookie) {
    return failure("OAuth transaction is missing or expired");
  }

  const transaction = decryptOAuthTransaction(cookie);

  if (!transaction) {
    return failure("OAuth transaction is invalid or expired");
  }

  const receivedState = states[0];

  if (!receivedState || !isValidState(receivedState, transaction.state)) {
    return failure("OAuth state validation failed");
  }

  // TaskFlow may return an OAuth error instead of an authorization code.
  if (errors.length === 1) {
    return failure("TaskFlow authorization was not completed");
  }

  const code = codes[0];

  if (!code) {
    return failure("Authorization code is missing");
  }

  const clientId = process.env.TASKFLOW_OAUTH_CLIENT_ID;
  const clientSecret = process.env.TASKFLOW_OAUTH_CLIENT_SECRET;
  const issuer = process.env.TASKFLOW_OAUTH_ISSUER;
  const resource = process.env.TASKFLOW_MCP_RESOURCE;
  const callbackUrl = process.env.TASKFLOW_OAUTH_CALLBACK_URL;

  if (!clientId || !clientSecret || !issuer || !resource || !callbackUrl) {
    return failure("TaskFlow OAuth configuration is incomplete", 500);
  }

  try {
    const tokenEndpoint = new URL("/api/auth/oauth2/token", issuer);

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl,
      code_verifier: transaction.codeVerifier,
      resource,
    });

    const tokenResponse = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${encodeBasicCredentials(
          clientId,
          clientSecret,
        )}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
      cache: "no-store",
    });

    if (!tokenResponse.ok) {
      // Do not expose or log token endpoint response details.
      return failure("TaskFlow token exchange failed", 502);
    }

    const tokenData: unknown = await tokenResponse.json();

    if (
      typeof tokenData !== "object" ||
      tokenData === null ||
      !("access_token" in tokenData) ||
      typeof tokenData.access_token !== "string" ||
      !tokenData.access_token ||
      !("token_type" in tokenData) ||
      typeof tokenData.token_type !== "string" ||
      !tokenData.token_type ||
      !("expires_in" in tokenData) ||
      typeof tokenData.expires_in !== "number" ||
      !Number.isFinite(tokenData.expires_in) ||
      tokenData.expires_in <= 0
    ) {
      return failure("TaskFlow returned an invalid token response", 502);
    }

    const refreshToken =
      (
        "refresh_token" in tokenData &&
        typeof tokenData.refresh_token === "string"
      ) ?
        tokenData.refresh_token
      : undefined;

    const scopes =
      "scope" in tokenData && typeof tokenData.scope === "string" ?
        tokenData.scope.split(/\s+/).filter(Boolean)
      : DEFAULT_SCOPES;

    await saveTaskFlowTokens({
      accessToken: tokenData.access_token,
      refreshToken,
      tokenType: tokenData.token_type,
      scopes,
      expiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
    });

    return clearTransactionCookie(
      NextResponse.json({
        success: true,
        message: "TaskFlow integration connected successfully",
      }),
    );
  } catch {
    // Avoid exposing internal errors or sensitive token-related data.
    return failure("Unable to complete TaskFlow integration", 500);
  }
}
