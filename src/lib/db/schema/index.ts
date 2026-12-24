import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const integrationStatusEnum = pgEnum("integration_status", [
  "connected",
  "disconnected",
  "error",
]);

export const taskflowIntegrations = pgTable("taskflow_integrations", {
  id: uuid("id").defaultRandom().primaryKey(),

  status: integrationStatusEnum("status").notNull().default("connected"),

  encryptedAccessToken: text("encrypted_access_token"),

  encryptedRefreshToken: text("encrypted_refresh_token"),

  tokenType: text("token_type").notNull(),

  scopes: text("scopes").array().notNull(),

  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
  }).notNull(),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});
