// server/routers.ts - tRPC API routes for DrawTalk
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import {
  createRoom,
  getRoomByRoomId,
  addStrokes,
  getVisibleStrokesForRoom,
  getAllStrokesForRoom,
  getHiddenStrokesForRoom,
  createTurn,
  updateTurnInterpretation,
  getTurnCountForRoom
} from "./db";
import { processAiTurn } from "./aiDrawing";
import type { Stroke, Point } from "../shared/drawtalk";

// Zod schemas for validation
const PointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  t: z.number().optional()
});

const StrokeSchema = z.object({
  strokeId: z.string(),
  layer: z.enum(["user_visible", "ai_visible", "ai_hidden"]),
  actor: z.enum(["user", "ai"]),
  tool: z.enum(["pen", "eraser", "marker", "shape"]),
  color: z.string(),
  width: z.number().positive(),
  points: z.array(PointSchema),
  meta: z.record(z.string(), z.unknown()).optional()
});

const SendTurnRequestSchema = z.object({
  turnId: z.string().optional(),
  userNewStrokes: z.array(StrokeSchema),
  userCanvasImageBase64: z.string()
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // DrawTalk Room Management
  room: router({
    // Create a new drawing room
    create: publicProcedure.mutation(async ({ ctx }) => {
      const roomId = nanoid(12);
      const userId = ctx.user?.id;
      
      await createRoom(roomId, userId);
      
      return { roomId };
    }),

    // Get room state (visible strokes only)
    getState: publicProcedure
      .input(z.object({ roomId: z.string() }))
      .query(async ({ input }) => {
        const { roomId } = input;
        
        const room = await getRoomByRoomId(roomId);
        if (!room) {
          throw new Error("Room not found");
        }

        const strokes = await getVisibleStrokesForRoom(roomId);
        const turnCount = await getTurnCountForRoom(roomId);

        return {
          roomId,
          strokes,
          turnCount
        };
      }),

    // Submit a turn (user draws → AI responds)
    submitTurn: publicProcedure
      .input(z.object({
        roomId: z.string(),
        ...SendTurnRequestSchema.shape
      }))
      .mutation(async ({ input }) => {
        const { roomId, turnId: providedTurnId, userNewStrokes, userCanvasImageBase64 } = input;

        // Verify room exists
        const room = await getRoomByRoomId(roomId);
        if (!room) {
          throw new Error("Room not found");
        }

        // Generate turn ID if not provided
        const turnId = providedTurnId || nanoid(12);

        // Validate and sanitize user strokes
        const sanitizedUserStrokes: Stroke[] = userNewStrokes.map((stroke, index) => ({
          ...stroke,
          strokeId: stroke.strokeId || `user-${turnId}-${index}`,
          layer: "user_visible" as const,
          actor: "user" as const,
          // Clamp points to [0, 1] range
          points: stroke.points.map(p => ({
            x: Math.max(0, Math.min(1, p.x)),
            y: Math.max(0, Math.min(1, p.y)),
            t: p.t
          }))
        }));

        // Create turn record
        await createTurn({
          turnId,
          roomId
        });

        // Save user strokes to database
        if (sanitizedUserStrokes.length > 0) {
          await addStrokes(sanitizedUserStrokes.map(stroke => ({
            strokeId: stroke.strokeId,
            roomId,
            turnId,
            layer: stroke.layer,
            actor: stroke.actor,
            tool: stroke.tool,
            color: stroke.color,
            width: stroke.width,
            points: stroke.points,
            meta: stroke.meta
          })));
        }

        // Get all strokes for AI context
        const allStrokes = await getAllStrokesForRoom(roomId);
        const hiddenStrokes = await getHiddenStrokesForRoom(roomId);

        // Process AI turn
        const aiResponse = await processAiTurn(
          roomId,
          turnId,
          userCanvasImageBase64,
          allStrokes.filter(s => s.layer !== "ai_hidden"),
          hiddenStrokes,
          sanitizedUserStrokes
        );

        // Update turn with interpretation
        await updateTurnInterpretation(turnId, aiResponse.interpretation);

        // Save AI strokes to database
        const allAiStrokes = [...aiResponse.visibleStrokes, ...aiResponse.hiddenStrokes];
        if (allAiStrokes.length > 0) {
          await addStrokes(allAiStrokes.map(stroke => ({
            strokeId: stroke.strokeId,
            roomId,
            turnId,
            layer: stroke.layer,
            actor: stroke.actor,
            tool: stroke.tool,
            color: stroke.color,
            width: stroke.width,
            points: stroke.points,
            meta: stroke.meta
          })));
        }

        return {
          turnId,
          roomId,
          aiVisibleStrokes: aiResponse.visibleStrokes,
          interpretation: aiResponse.interpretation
        };
      })
  })
});

export type AppRouter = typeof appRouter;
