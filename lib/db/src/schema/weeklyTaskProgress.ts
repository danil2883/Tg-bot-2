import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const weeklyTaskProgressTable = pgTable("weekly_task_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  year: integer("year").notNull(),
  weekNumber: integer("week_number").notNull(),
  taskCode: text("task_code").notNull(),
  progress: integer("progress").notNull().default(0),
  completed: boolean("completed").notNull().default(false),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export type WeeklyTaskProgress = typeof weeklyTaskProgressTable.$inferSelect;
