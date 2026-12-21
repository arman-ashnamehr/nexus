import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

import { encryptOAuthTransaction } from "@/lib/integrations/taskflow/oauth-transaction";

const TRANSACTION_COOKIE = "nexus_taskflow_oauth";

const SCOPES = [
  "openid",
  "offline_access",
  "workspaces:read",
  "projects:read",
  "tasks:read",
];

export async function GET() {
  const clientId = process.env.TASKFLOW_OAUTH_CLIENT_ID;
  const issuer = process.env.TASKFLOW_OAUTH_ISSUER;
  const resource = process.env.TASKFLOW_MCP_RESOURCE;
  const callbackUrl = process.env.TASKFLOW_OAUTH_CALLBACK_URL;

  if (!clientId || !issuer || !resource || !callbackUrl) {
    return NextResponse.json(
      { error: "TaskFlow OAuth configuration is incomplete" },
      { status: 500 },
    );
  }

  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");

  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const transaction = encryptOAuthTransaction({
    state,
    codeVerifier,
    createdAt: Date.now(),
  });

  const authorizationUrl = new URL("/api/auth/oauth2/authorize", issuer);

  authorizationUrl.searchParams.set("response_type", "code");
  authorizationUrl.searchParams.set("client_id", clientId);
  authorizationUrl.searchParams.set("redirect_uri", callbackUrl);
  authorizationUrl.searchParams.set("scope", SCOPES.join(" "));
  authorizationUrl.searchParams.set("state", state);
  authorizationUrl.searchParams.set("code_challenge", codeChallenge);
  authorizationUrl.searchParams.set("code_challenge_method", "S256");
  authorizationUrl.searchParams.set("resource", resource);
  const response = NextResponse.redirect(authorizationUrl);

  response.cookies.set(TRANSACTION_COOKIE, transaction, {
    //HttpOnly cookie: Browser JavaScript cannot read the transaction.
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations/taskflow",
    //Ten-minute expiry: The transaction cannot be reused indefinitely.
    maxAge: 600,
  });

  return response;
}
