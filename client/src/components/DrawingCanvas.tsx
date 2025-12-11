// client/src/components/DrawingCanvas.tsx - Main drawing canvas component
import { useRef, useEffect, useState, useCallback } from "react";
import type { ClientStroke, Point, ToolId } from "@shared/drawtalk";

interface DrawingCanvasProps {
  strokes: ClientStroke[];
  onStrokesChange: (strokes: ClientStroke[]) => void;
  tool: ToolId;
  color: string;
  width: number;
  disabled?: boolean;
  animatingStrokes?: ClientStroke[];
}

const CANVAS_SIZE = 512;

export function DrawingCanvas({
  strokes,
  onStrokesChange,
  tool,
  color,
  width,
  disabled = false,
  animatingStrokes = []
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const animationRef = useRef<number | null>(null);
  const animationProgressRef = useRef<Map<string, number>>(new Map());

  // Get normalized coordinates from mouse/touch event
  const getNormalizedCoords = useCallback((e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX: number, clientY: number;
    if ("touches" in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = ((clientX - rect.left) * scaleX) / canvas.width;
    const y = ((clientY - rect.top) * scaleY) / canvas.height;

    return {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
      t: Date.now()
    };
  }, []);

  // Draw a single stroke on canvas
  const drawStroke = useCallback((
    ctx: CanvasRenderingContext2D,
    stroke: ClientStroke,
    pointsToRender?: Point[]
  ) => {
    const points = pointsToRender || stroke.points;
    if (points.length < 2) return;

    ctx.beginPath();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (stroke.tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
    } else if (stroke.tool === "marker") {
      ctx.globalAlpha = 0.5;
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    const startX = points[0].x * CANVAS_SIZE;
    const startY = points[0].y * CANVAS_SIZE;
    ctx.moveTo(startX, startY);

    for (let i = 1; i < points.length; i++) {
      const x = points[i].x * CANVAS_SIZE;
      const y = points[i].y * CANVAS_SIZE;
      ctx.lineTo(x, y);
    }

    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }, []);

  // Render all strokes
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw all completed strokes (only visible layers)
    strokes
      .filter(s => s.layer === "user_visible" || s.layer === "ai_visible")
      .forEach(stroke => drawStroke(ctx, stroke));

    // Draw animating strokes with progress
    animatingStrokes.forEach(stroke => {
      const progress = animationProgressRef.current.get(stroke.strokeId) || 0;
      if (progress > 0 && stroke.points.length > 0) {
        const pointCount = Math.ceil(stroke.points.length * progress);
        const pointsToRender = stroke.points.slice(0, pointCount);
        if (pointsToRender.length >= 2) {
          drawStroke(ctx, stroke, pointsToRender);
        }
      }
    });

    // Draw current stroke being drawn
    if (currentStroke.length >= 2) {
      const tempStroke: ClientStroke = {
        strokeId: "temp",
        layer: "user_visible",
        actor: "user",
        tool,
        color: tool === "eraser" ? "#ffffff" : color,
        width,
        points: currentStroke
      };
      drawStroke(ctx, tempStroke);
    }
  }, [strokes, animatingStrokes, currentStroke, tool, color, width, drawStroke]);

  // Animation loop for AI strokes
  useEffect(() => {
    if (animatingStrokes.length === 0) {
      animationProgressRef.current.clear();
      return;
    }

    const animationDuration = 500; // ms per stroke
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      
      animatingStrokes.forEach((stroke, index) => {
        const strokeStartTime = index * 100; // Stagger start times
        const strokeElapsed = elapsed - strokeStartTime;
        const progress = Math.min(1, Math.max(0, strokeElapsed / animationDuration));
        animationProgressRef.current.set(stroke.strokeId, progress);
      });

      renderCanvas();

      // Check if all animations are complete
      const allComplete = animatingStrokes.every(stroke => 
        (animationProgressRef.current.get(stroke.strokeId) || 0) >= 1
      );

      if (!allComplete) {
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [animatingStrokes, renderCanvas]);

  // Re-render when strokes change
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Handle mouse/touch down
  const handleStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (disabled) return;
    e.preventDefault();
    
    const point = getNormalizedCoords(e);
    setIsDrawing(true);
    setCurrentStroke([point]);
  }, [disabled, getNormalizedCoords]);

  // Handle mouse/touch move
  const handleMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || disabled) return;
    e.preventDefault();

    const point = getNormalizedCoords(e);
    setCurrentStroke(prev => [...prev, point]);
  }, [isDrawing, disabled, getNormalizedCoords]);

  // Handle mouse/touch end
  const handleEnd = useCallback(() => {
    if (!isDrawing) return;
    setIsDrawing(false);

    if (currentStroke.length >= 2) {
      const newStroke: ClientStroke = {
        strokeId: `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        layer: "user_visible",
        actor: "user",
        tool,
        color: tool === "eraser" ? "#ffffff" : color,
        width,
        points: currentStroke,
        sent: false
      };
      onStrokesChange([...strokes, newStroke]);
    }

    setCurrentStroke([]);
  }, [isDrawing, currentStroke, tool, color, width, strokes, onStrokesChange]);

  // Get canvas as base64 image
  const getCanvasImage = useCallback((): string => {
    const canvas = canvasRef.current;
    if (!canvas) return "";
    
    return canvas.toDataURL("image/png").split(",")[1];
  }, []);

  // Expose getCanvasImage method
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      (canvas as HTMLCanvasElement & { getCanvasImage: () => string }).getCanvasImage = getCanvasImage;
    }
  }, [getCanvasImage]);

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_SIZE}
      height={CANVAS_SIZE}
      className="border border-border rounded-lg bg-white touch-none cursor-crosshair w-full max-w-[512px] aspect-square"
      onMouseDown={handleStart}
      onMouseMove={handleMove}
      onMouseUp={handleEnd}
      onMouseLeave={handleEnd}
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
      style={{ opacity: disabled ? 0.7 : 1 }}
    />
  );
}

// Export a ref-based version for accessing canvas methods
export type DrawingCanvasRef = {
  getCanvasImage: () => string;
  clearCanvas: () => void;
};
