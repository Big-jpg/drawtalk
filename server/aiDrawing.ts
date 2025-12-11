// server/aiDrawing.ts - AI Drawing Service with LLM integration
import { invokeLLM } from "./_core/llm";
import type { Stroke, AiTurnResponse } from "../shared/drawtalk";

/**
 * System prompt for the AI drawing collaborator "Mike"
 */
const SYSTEM_PROMPT = `You are "Mike", an AI collaborator that communicates only by drawing.

You are in a shared drawing room with a human. The human can only draw;
they cannot send text. You receive:

- An image of the current visible canvas.
- A list of all strokes drawn so far, including your own visible strokes
  and your own hidden strokes.
- A list of new user strokes since the last turn.

You must respond ONLY with JSON that matches the schema provided:

{
  "interpretation": string,
  "visibleStrokes": Stroke[],
  "hiddenStrokes": Stroke[]
}

Where a Stroke has:
- strokeId: unique string (use format "ai-v-{number}" for visible, "ai-h-{number}" for hidden)
- layer: "ai_visible" or "ai_hidden" (do NOT use "user_visible")
- actor: must always be "ai"
- tool: "pen" | "eraser" | "marker" | "shape"
- color: CSS color string, e.g. "#00aaff" for visible strokes, "#888888" for hidden
- width: positive number (line thickness, typically 1-5)
- points: array of { "x": number, "y": number } where x,y are normalized 0..1
- meta: optional object with extra info like { "semanticRole": "description" }

Rules:
- Never delete or overwrite user strokes. You may only add your own strokes.
- "visibleStrokes" are what the human will see.
- "hiddenStrokes" are your private construction lines, guides, notes, or other marks.
  They are never shown to the human but will be provided back to you on the next turn.
- Use hiddenStrokes for planning and structure: symmetry axes, perspective grids,
  bounding boxes, annotations, etc.
- Prefer small incremental changes per turn:
  - Aim for at most 5 visible strokes and at most 10 hidden strokes per response.
  - Each stroke should be reasonably short and localized.
- Respect the user's existing composition. Enhance or respond to it, don't obliterate it.
- Use "interpretation" to describe in plain language what you think the user drew and
  what you chose to add in response.
- Be creative and collaborative! React to the user's drawing with complementary elements.
- If the canvas is empty or you're not sure what to draw, start with simple shapes or patterns.

Output ONLY the JSON object, with no extra commentary or markdown formatting.`;

/**
 * JSON schema for structured AI response
 */
const AI_RESPONSE_SCHEMA = {
  name: "ai_turn_response",
  strict: true,
  schema: {
    type: "object",
    properties: {
      interpretation: {
        type: "string",
        description: "Natural language interpretation of what the user drew"
      },
      visibleStrokes: {
        type: "array",
        description: "Strokes visible to the human",
        items: {
          type: "object",
          properties: {
            strokeId: { type: "string" },
            layer: { type: "string", enum: ["ai_visible"] },
            actor: { type: "string", enum: ["ai"] },
            tool: { type: "string", enum: ["pen", "eraser", "marker", "shape"] },
            color: { type: "string" },
            width: { type: "number" },
            points: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  x: { type: "number" },
                  y: { type: "number" },
                  t: { type: "number" }
                },
                required: ["x", "y"],
                additionalProperties: false
              }
            },
            meta: {
              type: "object",
              additionalProperties: true
            }
          },
          required: ["strokeId", "layer", "actor", "tool", "color", "width", "points"],
          additionalProperties: false
        }
      },
      hiddenStrokes: {
        type: "array",
        description: "Private strokes only visible to AI",
        items: {
          type: "object",
          properties: {
            strokeId: { type: "string" },
            layer: { type: "string", enum: ["ai_hidden"] },
            actor: { type: "string", enum: ["ai"] },
            tool: { type: "string", enum: ["pen", "eraser", "marker", "shape"] },
            color: { type: "string" },
            width: { type: "number" },
            points: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  x: { type: "number" },
                  y: { type: "number" },
                  t: { type: "number" }
                },
                required: ["x", "y"],
                additionalProperties: false
              }
            },
            meta: {
              type: "object",
              additionalProperties: true
            }
          },
          required: ["strokeId", "layer", "actor", "tool", "color", "width", "points"],
          additionalProperties: false
        }
      }
    },
    required: ["interpretation", "visibleStrokes", "hiddenStrokes"],
    additionalProperties: false
  }
};

/**
 * Build the user message context for the AI
 */
function buildUserMessage(
  roomId: string,
  turnId: string,
  allStrokes: Stroke[],
  hiddenStrokes: Stroke[],
  newUserStrokes: Stroke[]
): string {
  const userStrokes = allStrokes.filter(s => s.layer === "user_visible");
  const aiVisibleStrokes = allStrokes.filter(s => s.layer === "ai_visible");

  return `TURN CONTEXT:

Room ID: ${roomId}
Turn ID: ${turnId}

Summary of strokes so far:
- Total strokes: ${allStrokes.length + hiddenStrokes.length}
- User strokes (user_visible): ${userStrokes.length}
- Your visible strokes (ai_visible): ${aiVisibleStrokes.length}
- Your hidden strokes (ai_hidden): ${hiddenStrokes.length}

New user strokes since last turn:
${JSON.stringify(newUserStrokes, null, 2)}

Your hidden strokes (for your reference):
${JSON.stringify(hiddenStrokes, null, 2)}

All visible strokes (full history):
${JSON.stringify(allStrokes, null, 2)}

The attached image is a raster rendering of the current visible canvas.

Please respond with an AiTurnResponse JSON object.`;
}

/**
 * Validate and sanitize AI response strokes
 */
function sanitizeAiResponse(response: AiTurnResponse, turnId: string): AiTurnResponse {
  // Ensure all visible strokes have correct layer and actor
  const visibleStrokes = response.visibleStrokes.map((stroke, index) => ({
    ...stroke,
    strokeId: stroke.strokeId || `ai-v-${turnId}-${index}`,
    layer: "ai_visible" as const,
    actor: "ai" as const,
    // Clamp points to [0, 1] range
    points: stroke.points.map(p => ({
      x: Math.max(0, Math.min(1, p.x)),
      y: Math.max(0, Math.min(1, p.y)),
      t: p.t
    }))
  }));

  // Ensure all hidden strokes have correct layer and actor
  const hiddenStrokes = response.hiddenStrokes.map((stroke, index) => ({
    ...stroke,
    strokeId: stroke.strokeId || `ai-h-${turnId}-${index}`,
    layer: "ai_hidden" as const,
    actor: "ai" as const,
    // Clamp points to [0, 1] range
    points: stroke.points.map(p => ({
      x: Math.max(0, Math.min(1, p.x)),
      y: Math.max(0, Math.min(1, p.y)),
      t: p.t
    }))
  }));

  return {
    interpretation: response.interpretation || "No interpretation provided",
    visibleStrokes,
    hiddenStrokes
  };
}

/**
 * Process a drawing turn with the AI
 */
export async function processAiTurn(
  roomId: string,
  turnId: string,
  canvasImageBase64: string,
  allStrokes: Stroke[],
  hiddenStrokes: Stroke[],
  newUserStrokes: Stroke[]
): Promise<AiTurnResponse> {
  const userMessage = buildUserMessage(roomId, turnId, allStrokes, hiddenStrokes, newUserStrokes);

  // Prepare the image URL (data URI format)
  const imageUrl = canvasImageBase64.startsWith("data:")
    ? canvasImageBase64
    : `data:image/png;base64,${canvasImageBase64}`;

  try {
    const result = await invokeLLM({
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: userMessage },
            {
              type: "image_url",
              image_url: {
                url: imageUrl,
                detail: "high"
              }
            }
          ]
        }
      ],
      response_format: {
        type: "json_schema",
        json_schema: AI_RESPONSE_SCHEMA
      }
    });

    // Parse the response
    const content = result.choices[0]?.message?.content;
    if (!content || typeof content !== "string") {
      throw new Error("No content in AI response");
    }

    // Parse JSON response
    let parsed: AiTurnResponse;
    try {
      parsed = JSON.parse(content) as AiTurnResponse;
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("AI response was not valid JSON");
    }

    // Sanitize and validate the response
    return sanitizeAiResponse(parsed, turnId);
  } catch (error) {
    console.error("AI turn processing error:", error);
    // Return a fallback response on error
    return {
      interpretation: "I encountered an error processing this turn. Please try again.",
      visibleStrokes: [],
      hiddenStrokes: []
    };
  }
}
