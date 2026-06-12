import { pgTable, text, serial, integer, boolean, timestamp, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  telegramId: bigint("telegram_id", { mode: "number" }).notNull().unique(),
  username: text("username"),
  firstName: text("first_name").notNull(),
  lastName: text("last_name"),
  language: text("language").notNull().default("en"),
  isPremium: boolean("is_premium").notNull().default(false),
  premiumExpiresAt: timestamp("premium_expires_at", { withTimezone: true }),
  rating: integer("rating").notNull().default(0),
  requestCount: integer("request_count").notNull().default(0),
  answerCount: integer("answer_count").notNull().default(0),
  likeCount: integer("like_count").notNull().default(0),
  reportCount: integer("report_count").notNull().default(0),
  isBanned: boolean("is_banned").notNull().default(false),
  bannedReason: text("banned_reason"),
  bannedAt: timestamp("banned_at", { withTimezone: true }),
  mutedUntil: timestamp("muted_until", { withTimezone: true }),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  feedPosition: integer("feed_position").notNull().default(0),
  taskPoints: integer("task_points").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
