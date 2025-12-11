import { eq, and, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, rooms, strokes, turns, InsertRoom, InsertStroke, InsertTurn } from "../drizzle/schema";
import type { Stroke, Point } from "../shared/drawtalk";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ============ DrawTalk Room Queries ============

export async function createRoom(roomId: string, userId?: number): Promise<void> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  await db.insert(rooms).values({
    roomId,
    userId: userId ?? null,
  });
}

export async function getRoomByRoomId(roomId: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(rooms).where(eq(rooms.roomId, roomId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ============ DrawTalk Stroke Queries ============

export async function addStrokes(strokesData: InsertStroke[]): Promise<void> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  if (strokesData.length === 0) return;
  await db.insert(strokes).values(strokesData);
}

export async function getVisibleStrokesForRoom(roomId: string): Promise<Stroke[]> {
  const db = await getDb();
  if (!db) return [];

  const result = await db
    .select()
    .from(strokes)
    .where(
      and(
        eq(strokes.roomId, roomId),
        inArray(strokes.layer, ["user_visible", "ai_visible"])
      )
    )
    .orderBy(strokes.createdAt);

  return result.map(dbStrokeToStroke);
}

export async function getAllStrokesForRoom(roomId: string): Promise<Stroke[]> {
  const db = await getDb();
  if (!db) return [];

  const result = await db
    .select()
    .from(strokes)
    .where(eq(strokes.roomId, roomId))
    .orderBy(strokes.createdAt);

  return result.map(dbStrokeToStroke);
}

export async function getHiddenStrokesForRoom(roomId: string): Promise<Stroke[]> {
  const db = await getDb();
  if (!db) return [];

  const result = await db
    .select()
    .from(strokes)
    .where(
      and(
        eq(strokes.roomId, roomId),
        eq(strokes.layer, "ai_hidden")
      )
    )
    .orderBy(strokes.createdAt);

  return result.map(dbStrokeToStroke);
}

// Helper to convert DB stroke to Stroke type
function dbStrokeToStroke(dbStroke: typeof strokes.$inferSelect): Stroke {
  return {
    strokeId: dbStroke.strokeId,
    layer: dbStroke.layer,
    actor: dbStroke.actor,
    tool: dbStroke.tool,
    color: dbStroke.color,
    width: dbStroke.width,
    points: dbStroke.points as Point[],
    meta: dbStroke.meta as Record<string, unknown> | undefined,
  };
}

// ============ DrawTalk Turn Queries ============

export async function createTurn(turnData: InsertTurn): Promise<void> {
  const db = await getDb();
  if (!db) {
    throw new Error("Database not available");
  }

  await db.insert(turns).values(turnData);
}

export async function updateTurnInterpretation(turnId: string, interpretation: string): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db.update(turns).set({ interpretation }).where(eq(turns.turnId, turnId));
}

export async function getTurnCountForRoom(roomId: string): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const result = await db.select().from(turns).where(eq(turns.roomId, roomId));
  return result.length;
}
