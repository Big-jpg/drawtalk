// client/src/pages/Home.tsx - Landing page with room creation
import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Pencil, MessageSquare, Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();
  const [joinRoomId, setJoinRoomId] = useState("");

  const createRoomMutation = trpc.room.create.useMutation({
    onSuccess: (data) => {
      toast.success("Room created!");
      setLocation(`/room/${data.roomId}`);
    },
    onError: (error) => {
      toast.error("Failed to create room", {
        description: error.message
      });
    }
  });

  const handleCreateRoom = () => {
    createRoomMutation.mutate();
  };

  const handleJoinRoom = () => {
    if (!joinRoomId.trim()) {
      toast.error("Please enter a room ID");
      return;
    }
    setLocation(`/room/${joinRoomId.trim()}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16 md:py-24">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            DrawTalk
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground mb-8">
            Communicate with AI through drawing only. No text, just visual conversation.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              onClick={handleCreateRoom}
              disabled={createRoomMutation.isPending}
              className="gap-2"
            >
              {createRoomMutation.isPending ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Pencil className="h-5 w-5" />
              )}
              Start Drawing
            </Button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
          <Card>
            <CardHeader>
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <Pencil className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Draw to Communicate</CardTitle>
              <CardDescription>
                Express yourself through drawings. Use pen, marker, and eraser tools to create visual messages.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <MessageSquare className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>AI Responds Visually</CardTitle>
              <CardDescription>
                The AI interprets your drawings and responds with its own visual elements. Watch as it draws in real-time.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <EyeOff className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Hidden AI Layer</CardTitle>
              <CardDescription>
                The AI maintains a private layer for construction lines and planning that you never see, enabling smarter responses.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Join Room Section */}
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle>Join Existing Room</CardTitle>
            <CardDescription>
              Enter a room ID to join an existing drawing session
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                placeholder="Enter room ID..."
                value={joinRoomId}
                onChange={(e) => setJoinRoomId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleJoinRoom()}
              />
              <Button onClick={handleJoinRoom} className="gap-2">
                Join
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* How It Works */}
        <div className="max-w-3xl mx-auto mt-16">
          <h2 className="text-2xl font-bold text-center mb-8">How It Works</h2>
          <div className="space-y-6">
            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
                1
              </div>
              <div>
                <h3 className="font-semibold mb-1">You Draw</h3>
                <p className="text-muted-foreground">
                  Use the canvas to draw anything - shapes, symbols, arrows, or abstract patterns. 
                  The AI sees everything you draw.
                </p>
              </div>
            </div>
            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
                2
              </div>
              <div>
                <h3 className="font-semibold mb-1">Click Send</h3>
                <p className="text-muted-foreground">
                  When you are ready, click Send. Your drawing is captured as an image and sent to the AI 
                  along with stroke data.
                </p>
              </div>
            </div>
            <div className="flex gap-4 items-start">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
                3
              </div>
              <div>
                <h3 className="font-semibold mb-1">AI Responds</h3>
                <p className="text-muted-foreground">
                  The AI interprets your drawing and responds with its own strokes. Watch as they animate 
                  onto the canvas. The conversation continues!
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
