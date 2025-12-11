// shared/drawtalk.ts - DrawTalk-specific TypeScript types

/**
 * Normalized coordinates [0, 1] for consistent scaling across canvas sizes
 */
export interface Point {
  x: number; // 0..1
  y: number; // 0..1
  t?: number; // optional timestamp (ms since epoch or relative)
}

/**
 * Layer identifiers for the three-layer stroke system
 */
export type LayerId = "user_visible" | "ai_visible" | "ai_hidden";

/**
 * Actor identifiers for stroke ownership
 */
export type ActorId = "user" | "ai";

/**
 * Available drawing tools
 */
export type ToolId = "pen" | "eraser" | "marker" | "shape";

/**
 * A single stroke on the canvas
 */
export interface Stroke {
  strokeId: string;
  layer: LayerId;
  actor: ActorId;
  tool: ToolId;
  color: string; // CSS color string, e.g. "#000000"
  width: number; // in px at base resolution
  points: Point[];
  meta?: Record<string, unknown>;
}

/**
 * AI response envelope - what the LLM must output as JSON
 */
export interface AiTurnResponse {
  // Natural language interpretation of what the user drew (for logging, not shown by default)
  interpretation: string;
  // Strokes that should be visible to the human
  visibleStrokes: Stroke[];
  // Strokes that are private to the AI, never sent to the frontend
  hiddenStrokes: Stroke[];
}

/**
 * Turn data - represents one Send cycle
 */
export interface Turn {
  turnId: string;
  roomId: string;
  createdAt: string; // ISO timestamp

  // User input for this turn (new since last turn)
  userNewStrokes: Stroke[];

  // AI output for this turn
  aiVisibleStrokes?: Stroke[];
  aiHiddenStrokes?: Stroke[];

  // AI interpretation (for logging/debugging)
  interpretation?: string;
}

/**
 * Room state - backend state per session
 */
export interface RoomState {
  roomId: string;
  // Full stroke history (only visible strokes for frontend)
  strokes: Stroke[];
  // Turn history
  turns: Turn[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Request to send a turn (human → AI)
 */
export interface SendTurnRequest {
  // client-generated or server-generated
  turnId?: string;
  // strokes drawn since last Send
  userNewStrokes: Stroke[];
  // snapshot of the current visible canvas as an image (base64-encoded PNG/JPEG)
  userCanvasImageBase64: string;
}

/**
 * Response from sending a turn (to frontend)
 */
export interface SendTurnResponse {
  turnId: string;
  roomId: string;
  aiVisibleStrokes: Stroke[];
  interpretation?: string;
}

/**
 * Response when creating a new room
 */
export interface CreateRoomResponse {
  roomId: string;
}

/**
 * Response when getting room state
 */
export interface GetRoomStateResponse {
  roomId: string;
  strokes: Stroke[]; // only user_visible and ai_visible strokes
  turnCount: number;
}

/**
 * Client-side stroke extension for tracking sent status
 */
export interface ClientStroke extends Stroke {
  sent?: boolean;
}
