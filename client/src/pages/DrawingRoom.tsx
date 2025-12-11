// client/src/pages/DrawingRoom.tsx - Main drawing room page
import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { DrawingCanvas } from "@/components/DrawingCanvas";
import { DrawingToolbar } from "@/components/DrawingToolbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Copy, RefreshCw, Loader2 } from "lucide-react";
import type { ClientStroke, ToolId, Stroke } from "@shared/drawtalk";

const CANVAS_SIZE = 512;

export default function DrawingRoom() {
  const params = useParams<{ roomId: string }>();
  const [, setLocation] = useLocation();
  const roomId = params.roomId;

  // Drawing state
  const [strokes, setStrokes] = useState<ClientStroke[]>([]);
  const [tool, setTool] = useState<ToolId>("pen");
  const [color, setColor] = useState("#000000");
  const [width, setWidth] = useState(3);
  const [animatingStrokes, setAnimatingStrokes] = useState<ClientStroke[]>([]);
  const [turnCount, setTurnCount] = useState(0);
  
  // Canvas ref for getting image
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // API hooks
  const roomStateQuery = trpc.room.getState.useQuery(
    { roomId: roomId! },
    { enabled: !!roomId, refetchOnWindowFocus: false }
  );

  const submitTurnMutation = trpc.room.submitTurn.useMutation({
    onSuccess: (data) => {
      // Mark all user strokes as sent
      setStrokes(prev => prev.map(s => ({ ...s, sent: true })));
      
      // Animate AI strokes
      if (data.aiVisibleStrokes.length > 0) {
        const aiStrokes: ClientStroke[] = data.aiVisibleStrokes.map(s => ({
          ...s,
          sent: true
        }));
        setAnimatingStrokes(aiStrokes);
        
        // After animation, add to main strokes
        setTimeout(() => {
          setStrokes(prev => [...prev, ...aiStrokes]);
          setAnimatingStrokes([]);
        }, 500 + data.aiVisibleStrokes.length * 100);
      }

      setTurnCount(prev => prev + 1);
      
      if (data.interpretation) {
        toast.success("AI responded!", {
          description: data.interpretation.substring(0, 100) + (data.interpretation.length > 100 ? "..." : "")
        });
      }
    },
    onError: (error) => {
      toast.error("Failed to send turn", {
        description: error.message
      });
    }
  });

  // Load room state on mount
  useEffect(() => {
    if (roomStateQuery.data) {
      const loadedStrokes: ClientStroke[] = roomStateQuery.data.strokes.map(s => ({
        ...s,
        sent: true
      }));
      setStrokes(loadedStrokes);
      setTurnCount(roomStateQuery.data.turnCount);
    }
  }, [roomStateQuery.data]);

  // Get canvas image as base64
  const getCanvasImage = useCallback((): string => {
    // Find the canvas element
    const canvas = document.querySelector("canvas") as HTMLCanvasElement | null;
    if (!canvas) return "";
    
    return canvas.toDataURL("image/png").split(",")[1];
  }, []);

  // Handle send turn
  const handleSend = useCallback(() => {
    if (!roomId) return;

    const unsentStrokes = strokes.filter(s => !s.sent && s.actor === "user");
    const canvasImage = getCanvasImage();

    if (!canvasImage) {
      toast.error("Failed to capture canvas image");
      return;
    }

    submitTurnMutation.mutate({
      roomId,
      userNewStrokes: unsentStrokes.map(s => ({
        strokeId: s.strokeId,
        layer: s.layer,
        actor: s.actor,
        tool: s.tool,
        color: s.color,
        width: s.width,
        points: s.points,
        meta: s.meta
      })),
      userCanvasImageBase64: canvasImage
    });
  }, [roomId, strokes, getCanvasImage, submitTurnMutation]);

  // Handle clear canvas
  const handleClear = useCallback(() => {
    // Only clear unsent user strokes
    setStrokes(prev => prev.filter(s => s.sent || s.actor === "ai"));
    toast.info("Cleared your unsent drawings");
  }, []);

  // Copy room ID to clipboard
  const copyRoomId = useCallback(() => {
    if (roomId) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Room link copied to clipboard!");
    }
  }, [roomId]);

  // Check if there are unsent strokes
  const hasUnsentStrokes = strokes.some(s => !s.sent && s.actor === "user");
  const canSend = hasUnsentStrokes || strokes.length === 0;

  if (!roomId) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (roomStateQuery.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-muted-foreground">Loading room...</p>
      </div>
    );
  }

  if (roomStateQuery.isError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-destructive">Room not found or error loading room</p>
        <Button onClick={() => setLocation("/")}>Go Home</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">DrawTalk</h1>
            <p className="text-muted-foreground">
              Communicate with AI through drawing only
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={copyRoomId}
              className="gap-2"
            >
              <Copy className="h-4 w-4" />
              Share Room
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => roomStateQuery.refetch()}
              disabled={roomStateQuery.isFetching}
            >
              <RefreshCw className={`h-4 w-4 ${roomStateQuery.isFetching ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {/* Room Info */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm font-medium flex items-center justify-between">
              <span>Room: {roomId}</span>
              <span className="text-muted-foreground font-normal">
                Turns: {turnCount}
              </span>
            </CardTitle>
          </CardHeader>
        </Card>

        {/* Toolbar */}
        <DrawingToolbar
          tool={tool}
          onToolChange={setTool}
          color={color}
          onColorChange={setColor}
          width={width}
          onWidthChange={setWidth}
          onClear={handleClear}
          onSend={handleSend}
          isSending={submitTurnMutation.isPending}
          canSend={canSend}
        />

        {/* Canvas */}
        <div className="flex justify-center">
          <DrawingCanvas
            strokes={strokes}
            onStrokesChange={setStrokes}
            tool={tool}
            color={color}
            width={width}
            disabled={submitTurnMutation.isPending}
            animatingStrokes={animatingStrokes}
          />
        </div>

        {/* Instructions */}
        <Card>
          <CardContent className="py-4">
            <div className="text-sm text-muted-foreground space-y-2">
              <p><strong>How to use:</strong></p>
              <ul className="list-disc list-inside space-y-1">
                <li>Draw on the canvas using the pen, marker, or eraser tools</li>
                <li>Click <strong>Send</strong> to submit your drawing to the AI</li>
                <li>The AI will respond with its own drawings (shown in blue)</li>
                <li>Continue the visual conversation!</li>
              </ul>
              <p className="mt-3 text-xs">
                Tip: Use arrows, circles, and simple shapes to communicate. The AI understands visual gestures!
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
