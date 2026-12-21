import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export interface OAuthTransaction {
  state: string;
  codeVerifier: string;
  createdAt: number;
}

const MAX_AGE_MS = 10 * 60 * 1000;
const ALGORITHM = "aes-256-gcm";

function getEncryptionKey(): Buffer {
  const secret = process.env.TASKFLOW_OAUTH_STATE_SECRET;

  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw new Error("Invalid TASKFLOW_OAUTH_STATE_SECRET configuration");
  }

  return Buffer.from(secret, "hex");
}

export function encryptOAuthTransaction(transaction: OAuthTransaction): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(transaction), "utf8"),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return [
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptOAuthTransaction(
  value: string,
): OAuthTransaction | null {
  try {
    const [ivValue, tagValue, encryptedValue] = value.split(".");

    if (!ivValue || !tagValue || !encryptedValue) {
      return null;
    }

    const decipher = createDecipheriv(
      ALGORITHM,
      getEncryptionKey(),
      Buffer.from(ivValue, "base64url"),
    );

    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedValue, "base64url")),
      decipher.final(),
    ]).toString("utf8");

    const transaction = JSON.parse(decrypted) as OAuthTransaction;

    if (
      typeof transaction.state !== "string" ||
      typeof transaction.codeVerifier !== "string" ||
      typeof transaction.createdAt !== "number"
    ) {
      return null;
    }

    if (
      Date.now() - transaction.createdAt > MAX_AGE_MS ||
      transaction.createdAt > Date.now()
    ) {
      return null;
    }

    return transaction;
  } catch {
    return null;
  }
}
