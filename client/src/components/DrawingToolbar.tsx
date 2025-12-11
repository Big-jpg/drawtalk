// client/src/components/DrawingToolbar.tsx - Drawing tools toolbar
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Pen, Eraser, Highlighter, Trash2, Send, Loader2 } from "lucide-react";
import type { ToolId } from "@shared/drawtalk";

interface DrawingToolbarProps {
  tool: ToolId;
  onToolChange: (tool: ToolId) => void;
  color: string;
  onColorChange: (color: string) => void;
  width: number;
  onWidthChange: (width: number) => void;
  onClear: () => void;
  onSend: () => void;
  isSending: boolean;
  canSend: boolean;
}

const PRESET_COLORS = [
  "#000000", // Black
  "#374151", // Gray
  "#ef4444", // Red
  "#f97316", // Orange
  "#eab308", // Yellow
  "#22c55e", // Green
  "#06b6d4", // Cyan
  "#3b82f6", // Blue
  "#8b5cf6", // Purple
  "#ec4899", // Pink
];

export function DrawingToolbar({
  tool,
  onToolChange,
  color,
  onColorChange,
  width,
  onWidthChange,
  onClear,
  onSend,
  isSending,
  canSend
}: DrawingToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 p-3 bg-card border border-border rounded-lg">
      {/* Tool Selection */}
      <div className="flex items-center gap-1 border-r border-border pr-3">
        <Button
          variant={tool === "pen" ? "default" : "ghost"}
          size="icon"
          onClick={() => onToolChange("pen")}
          title="Pen"
        >
          <Pen className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "marker" ? "default" : "ghost"}
          size="icon"
          onClick={() => onToolChange("marker")}
          title="Marker"
        >
          <Highlighter className="h-4 w-4" />
        </Button>
        <Button
          variant={tool === "eraser" ? "default" : "ghost"}
          size="icon"
          onClick={() => onToolChange("eraser")}
          title="Eraser"
        >
          <Eraser className="h-4 w-4" />
        </Button>
      </div>

      {/* Color Picker */}
      {tool !== "eraser" && (
        <div className="flex items-center gap-2 border-r border-border pr-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" className="relative">
                <div
                  className="w-5 h-5 rounded-full border border-border"
                  style={{ backgroundColor: color }}
                />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3">
              <div className="grid grid-cols-5 gap-2">
                {PRESET_COLORS.map((presetColor) => (
                  <button
                    key={presetColor}
                    className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                      color === presetColor ? "border-primary ring-2 ring-primary/50" : "border-border"
                    }`}
                    style={{ backgroundColor: presetColor }}
                    onClick={() => onColorChange(presetColor)}
                  />
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <label className="text-sm text-muted-foreground">Custom:</label>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => onColorChange(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer"
                />
              </div>
            </PopoverContent>
          </Popover>
        </div>
      )}

      {/* Width Slider */}
      <div className="flex items-center gap-3 border-r border-border pr-3 min-w-[140px]">
        <span className="text-sm text-muted-foreground whitespace-nowrap">Size:</span>
        <Slider
          value={[width]}
          onValueChange={([value]) => onWidthChange(value)}
          min={1}
          max={20}
          step={1}
          className="w-20"
        />
        <span className="text-sm text-muted-foreground w-6">{width}</span>
      </div>

      {/* Clear Button */}
      <Button
        variant="outline"
        size="icon"
        onClick={onClear}
        title="Clear Canvas"
        disabled={isSending}
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Send Button */}
      <Button
        onClick={onSend}
        disabled={!canSend || isSending}
        className="gap-2"
      >
        {isSending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            Send
          </>
        )}
      </Button>
    </div>
  );
}
