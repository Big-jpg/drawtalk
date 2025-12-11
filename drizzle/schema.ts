// drizzle/schema.ts - Database schema for DrawTalk
import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Drawing rooms - each room is a collaborative drawing session
 */
export const rooms = mysqlTable("rooms", {
  id: int("id").autoincrement().primaryKey(),
  roomId: varchar("roomId", { length: 64 }).notNull().unique(),
  userId: int("userId"), // optional: owner of the room
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Room = typeof rooms.$inferSelect;
export type InsertRoom = typeof rooms.$inferInsert;

/**
 * Strokes - individual drawing strokes on the canvas
 * Points are stored as JSON array of {x, y, t?} objects
 */
export const strokes = mysqlTable("strokes", {
  id: int("id").autoincrement().primaryKey(),
  strokeId: varchar("strokeId", { length: 64 }).notNull(),
  roomId: varchar("roomId", { length: 64 }).notNull(),
  turnId: varchar("turnId", { length: 64 }), // which turn this stroke belongs to
  layer: mysqlEnum("layer", ["user_visible", "ai_visible", "ai_hidden"]).notNull(),
  actor: mysqlEnum("actor", ["user", "ai"]).notNull(),
  tool: mysqlEnum("tool", ["pen", "eraser", "marker", "shape"]).notNull(),
  color: varchar("color", { length: 32 }).notNull().default("#000000"),
  width: int("width").notNull().default(2),
  points: json("points").notNull(), // Array of Point objects
  meta: json("meta"), // Optional metadata
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DbStroke = typeof strokes.$inferSelect;
export type InsertStroke = typeof strokes.$inferInsert;

/**
 * Turns - each turn represents one Send cycle (user draws → AI responds)
 */
export const turns = mysqlTable("turns", {
  id: int("id").autoincrement().primaryKey(),
  turnId: varchar("turnId", { length: 64 }).notNull().unique(),
  roomId: varchar("roomId", { length: 64 }).notNull(),
  interpretation: text("interpretation"), // AI's interpretation of user drawing
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DbTurn = typeof turns.$inferSelect;
export type InsertTurn = typeof turns.$inferInsert;
