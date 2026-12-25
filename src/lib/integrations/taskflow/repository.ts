import "server-only";

import { eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { taskflowIntegrations } from "@/lib/db/schema";
import { decryptToken, encryptToken } from "./token-encryption";

const INTEGRATION_ID = "00000000-0000-4000-8000-000000000001";

export interface SaveTaskFlowTokensInput {
  accessToken: string;
  refreshToken?: string;
  tokenType: string;
  scopes: string[];
  expiresAt: Date;
}

export async function saveTaskFlowTokens(
  input: SaveTaskFlowTokensInput,
): Promise<void> {
  const encryptedAccessToken = encryptToken(input.accessToken);

  const encryptedRefreshToken =
    input.refreshToken ? encryptToken(input.refreshToken) : null;

  await db
    .insert(taskflowIntegrations)
    .values({
      id: INTEGRATION_ID,
      status: "connected",
      encryptedAccessToken,
      encryptedRefreshToken,
      tokenType: input.tokenType,
      scopes: input.scopes,
      accessTokenExpiresAt: input.expiresAt,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: taskflowIntegrations.id,
      set: {
        status: "connected",
        encryptedAccessToken,
        encryptedRefreshToken:
          input.refreshToken ?
            encryptedRefreshToken
          : sql`${taskflowIntegrations.encryptedRefreshToken}`,
        tokenType: input.tokenType,
        scopes: input.scopes,
        accessTokenExpiresAt: input.expiresAt,
        updatedAt: new Date(),
      },
    });
}

export async function getTaskFlowTokens() {
  const [integration] = await db
    .select()
    .from(taskflowIntegrations)
    .where(eq(taskflowIntegrations.id, INTEGRATION_ID))
    .limit(1);

  if (
    !integration ||
    integration.status !== "connected" ||
    !integration.encryptedAccessToken
  ) {
    return null;
  }

  return {
    accessToken: decryptToken(integration.encryptedAccessToken),
    refreshToken:
      integration.encryptedRefreshToken ?
        decryptToken(integration.encryptedRefreshToken)
      : null,
    tokenType: integration.tokenType,
    scopes: integration.scopes,
    expiresAt: integration.accessTokenExpiresAt,
  };
}

export async function disconnectTaskFlow(): Promise<void> {
  await db
    .update(taskflowIntegrations)
    .set({
      status: "disconnected",
      encryptedAccessToken: null,
      encryptedRefreshToken: null,
      updatedAt: new Date(),
    })
    .where(eq(taskflowIntegrations.id, INTEGRATION_ID));
}
