// server/room.test.ts - Tests for DrawTalk room and turn functionality
import { describe, expect, it, beforeEach, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the database functions
vi.mock("./db", () => ({
  createRoom: vi.fn().mockResolvedValue(undefined),
  getRoomByRoomId: vi.fn().mockImplementation((roomId: string) => {
    if (roomId === "test-room-123") {
      return Promise.resolve({
        id: 1,
        roomId: "test-room-123",
        userId: null,
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }
    return Promise.resolve(undefined);
  }),
  getVisibleStrokesForRoom: vi.fn().mockResolvedValue([]),
  getAllStrokesForRoom: vi.fn().mockResolvedValue([]),
  getHiddenStrokesForRoom: vi.fn().mockResolvedValue([]),
  getTurnCountForRoom: vi.fn().mockResolvedValue(0),
  addStrokes: vi.fn().mockResolvedValue(undefined),
  createTurn: vi.fn().mockResolvedValue(undefined),
  updateTurnInterpretation: vi.fn().mockResolvedValue(undefined),
  upsertUser: vi.fn().mockResolvedValue(undefined),
  getUserByOpenId: vi.fn().mockResolvedValue(undefined)
}));

// Mock the AI drawing service
vi.mock("./aiDrawing", () => ({
  processAiTurn: vi.fn().mockResolvedValue({
    interpretation: "Test interpretation",
    visibleStrokes: [
      {
        strokeId: "ai-v-test-1",
        layer: "ai_visible",
        actor: "ai",
        tool: "pen",
        color: "#00aaff",
        width: 2,
        points: [
          { x: 0.1, y: 0.1 },
          { x: 0.2, y: 0.2 }
        ]
      }
    ],
    hiddenStrokes: []
  })
}));

function createTestContext(authenticated = false): TrpcContext {
  const user = authenticated
    ? {
        id: 1,
        openId: "test-user",
        email: "test@example.com",
        name: "Test User",
        loginMethod: "manus",
        role: "user" as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date()
      }
    : null;

  return {
    user,
    req: {
      protocol: "https",
      headers: {}
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn()
    } as unknown as TrpcContext["res"]
  };
}

describe("room.create", () => {
  it("creates a new room and returns roomId", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.room.create();

    expect(result).toHaveProperty("roomId");
    expect(typeof result.roomId).toBe("string");
    expect(result.roomId.length).toBeGreaterThan(0);
  });

  it("creates room with user ID when authenticated", async () => {
    const ctx = createTestContext(true);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.room.create();

    expect(result).toHaveProperty("roomId");
    expect(typeof result.roomId).toBe("string");
  });
});

describe("room.getState", () => {
  it("returns room state for existing room", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.room.getState({ roomId: "test-room-123" });

    expect(result).toHaveProperty("roomId", "test-room-123");
    expect(result).toHaveProperty("strokes");
    expect(result).toHaveProperty("turnCount");
    expect(Array.isArray(result.strokes)).toBe(true);
  });

  it("throws error for non-existent room", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.room.getState({ roomId: "non-existent-room" })
    ).rejects.toThrow("Room not found");
  });
});

describe("room.submitTurn", () => {
  it("submits a turn with user strokes and gets AI response", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.room.submitTurn({
      roomId: "test-room-123",
      userNewStrokes: [
        {
          strokeId: "user-test-1",
          layer: "user_visible",
          actor: "user",
          tool: "pen",
          color: "#000000",
          width: 2,
          points: [
            { x: 0.5, y: 0.5 },
            { x: 0.6, y: 0.6 }
          ]
        }
      ],
      userCanvasImageBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    });

    expect(result).toHaveProperty("turnId");
    expect(result).toHaveProperty("roomId", "test-room-123");
    expect(result).toHaveProperty("aiVisibleStrokes");
    expect(Array.isArray(result.aiVisibleStrokes)).toBe(true);
    expect(result.aiVisibleStrokes.length).toBeGreaterThan(0);
    expect(result).toHaveProperty("interpretation");
  });

  it("validates stroke coordinates are normalized", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    // This should work with valid normalized coordinates
    const result = await caller.room.submitTurn({
      roomId: "test-room-123",
      userNewStrokes: [
        {
          strokeId: "user-test-2",
          layer: "user_visible",
          actor: "user",
          tool: "pen",
          color: "#ff0000",
          width: 3,
          points: [
            { x: 0, y: 0 },
            { x: 1, y: 1 }
          ]
        }
      ],
      userCanvasImageBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    });

    expect(result).toHaveProperty("turnId");
  });

  it("throws error for non-existent room", async () => {
    const ctx = createTestContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.room.submitTurn({
        roomId: "non-existent-room",
        userNewStrokes: [],
        userCanvasImageBase64: "test"
      })
    ).rejects.toThrow("Room not found");
  });
});
