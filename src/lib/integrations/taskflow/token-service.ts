import "server-only";

import { eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { taskflowIntegrations } from "@/lib/db/schema";
import { decryptToken, encryptToken } from "./token-encryption";

const INTEGRATION_ID = "00000000-0000-4000-8000-000000000001";

const REFRESH_BUFFER_MS = 60_000;
const REFRESH_TIMEOUT_MS = 10_000;

// PostgreSQL coordinates the refresh operation across application instances.
const REFRESH_LOCK_KEY = [17012026, 1] as const;

export class TaskFlowReauthorizationRequiredError extends Error {
  constructor() {
    super("TaskFlow authorization must be completed again");
    this.name = "TaskFlowReauthorizationRequiredError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function encodeBasicCredentials(
  clientId: string,
  clientSecret: string,
): string {
  const encode = (value: string) =>
    new URLSearchParams([["value", value]]).toString().slice("value=".length);

  return Buffer.from(`${encode(clientId)}:${encode(clientSecret)}`).toString(
    "base64",
  );
}

function getOAuthConfiguration() {
  const clientId = process.env.TASKFLOW_OAUTH_CLIENT_ID;
  const clientSecret = process.env.TASKFLOW_OAUTH_CLIENT_SECRET;
  const issuer = process.env.TASKFLOW_OAUTH_ISSUER;
  const resource = process.env.TASKFLOW_MCP_RESOURCE;

  if (!clientId || !clientSecret || !issuer || !resource) {
    throw new Error("TaskFlow OAuth configuration is incomplete");
  }

  return { clientId, clientSecret, issuer, resource };
}

export async function getValidTaskFlowAccessToken(): Promise<string> {
  const result = await db.transaction(async (tx) => {
    // Only one transaction can refresh this integration at a time.
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(${REFRESH_LOCK_KEY[0]}, ${REFRESH_LOCK_KEY[1]})`,
    );

    const [integration] = await tx
      .select()
      .from(taskflowIntegrations)
      .where(eq(taskflowIntegrations.id, INTEGRATION_ID))
      .limit(1);

    if (!integration || integration.status !== "connected") {
      throw new Error("TaskFlow integration is not connected");
    }

    const now = Date.now();

    // Another request may already have refreshed the token while
    // this request was waiting for the advisory lock.
    if (
      integration.encryptedAccessToken &&
      integration.accessTokenExpiresAt.getTime() > now + REFRESH_BUFFER_MS
    ) {
      return {
        accessToken: decryptToken(integration.encryptedAccessToken),
      };
    }

    if (!integration.encryptedRefreshToken) {
      await tx
        .update(taskflowIntegrations)
        .set({
          status: "error",
          encryptedAccessToken: null,
          updatedAt: new Date(),
        })
        .where(eq(taskflowIntegrations.id, INTEGRATION_ID));

      return { reauthorizationRequired: true as const };
    }

    const refreshToken = decryptToken(integration.encryptedRefreshToken);

    const { clientId, clientSecret, issuer, resource } =
      getOAuthConfiguration();

    const tokenEndpoint = new URL("/api/auth/oauth2/token", issuer);

    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      resource,
    });

    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${encodeBasicCredentials(clientId, clientSecret)}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    });

    const tokenData: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      // An invalid or revoked refresh token requires a new authorization flow.
      if (isRecord(tokenData) && tokenData.error === "invalid_grant") {
        await tx
          .update(taskflowIntegrations)
          .set({
            status: "error",
            encryptedAccessToken: null,
            encryptedRefreshToken: null,
            updatedAt: new Date(),
          })
          .where(eq(taskflowIntegrations.id, INTEGRATION_ID));

        return { reauthorizationRequired: true as const };
      }

      // Temporary failures leave the existing credentials untouched.
      throw new Error("TaskFlow token refresh failed");
    }

    if (
      !isRecord(tokenData) ||
      typeof tokenData.access_token !== "string" ||
      !tokenData.access_token ||
      typeof tokenData.token_type !== "string" ||
      tokenData.token_type.toLowerCase() !== "bearer" ||
      typeof tokenData.expires_in !== "number" ||
      !Number.isFinite(tokenData.expires_in) ||
      tokenData.expires_in <= 0
    ) {
      throw new Error("TaskFlow returned an invalid refresh response");
    }

    const nextRefreshToken =
      typeof tokenData.refresh_token === "string" && tokenData.refresh_token ?
        tokenData.refresh_token
      : refreshToken;

    const nextScopes =
      typeof tokenData.scope === "string" ?
        tokenData.scope.split(/\s+/).filter(Boolean)
      : integration.scopes;

    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000);

    await tx
      .update(taskflowIntegrations)
      .set({
        encryptedAccessToken: encryptToken(tokenData.access_token),
        encryptedRefreshToken: encryptToken(nextRefreshToken),
        tokenType: tokenData.token_type,
        scopes: nextScopes,
        accessTokenExpiresAt: expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(taskflowIntegrations.id, INTEGRATION_ID));

    return { accessToken: tokenData.access_token };
  });

  if ("reauthorizationRequired" in result) {
    throw new TaskFlowReauthorizationRequiredError();
  }

  return result.accessToken;
}
