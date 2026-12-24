import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

const VERSION = "v1";

function getEncryptionKey(): Buffer {
  const secret = process.env.TASKFLOW_TOKEN_ENCRYPTION_KEY;

  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw new Error("Invalid TASKFLOW_TOKEN_ENCRYPTION_KEY configuration");
  }

  return Buffer.from(secret, "hex");
}

export function encryptToken(token: string): string {
  if (!token) {
    throw new Error("Cannot encrypt an empty token");
  }

  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptToken(value: string): string {
  const [version, ivValue, authTagValue, encryptedValue] = value.split(".");

  if (version !== VERSION || !ivValue || !authTagValue || !encryptedValue) {
    throw new Error("Invalid encrypted token format");
  }

  const iv = Buffer.from(ivValue, "base64url");
  const authTag = Buffer.from(authTagValue, "base64url");
  const encrypted = Buffer.from(encryptedValue, "base64url");

  if (
    iv.length !== IV_LENGTH ||
    authTag.length !== AUTH_TAG_LENGTH ||
    encrypted.length === 0
  ) {
    throw new Error("Invalid encrypted token payload");
  }

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), iv);

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
