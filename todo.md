# DrawTalk Project TODO

## Core Data Model
- [x] Create shared TypeScript types (Point, Stroke, LayerId, ActorId, ToolId)
- [x] Create AiTurnResponse, Turn, RoomState interfaces
- [x] Create SendTurnRequest, SendTurnResponse interfaces

## Database Schema
- [x] Create rooms table for room state management
- [x] Create strokes table for stroke history
- [x] Create turns table for turn tracking
- [x] Run database migrations

## Backend API Endpoints
- [x] POST /api/rooms - Create new room
- [x] GET /api/rooms/:roomId/state - Get visible strokes for room
- [x] POST /api/rooms/:roomId/turn - Submit user turn and get AI response

## LLM Integration
- [x] Create system prompt for AI drawing collaborator
- [x] Implement vision model integration to interpret canvas images
- [x] Parse and validate AI JSON responses
- [x] Handle AI stroke generation with visible and hidden layers

## Frontend Canvas Interface
- [x] Create canvas drawing component with HTML5 Canvas
- [x] Implement pen tool with color and width options
- [x] Implement eraser tool
- [x] Implement marker tool
- [x] Implement clear canvas functionality
- [x] Normalize stroke coordinates to [0,1] range
- [x] Track strokes as arrays of points

## Turn-Based Interaction
- [x] Implement Send button to submit turns
- [x] Capture canvas as base64 image on send
- [x] Package user strokes and canvas image for API
- [x] Handle AI response and render visible strokes
- [x] Animate incoming AI strokes

## Room Management
- [x] Create room on app load or via button
- [x] Load existing room state on reconnect
- [x] Display room ID for sharing

## UI/UX
- [x] Design clean, functional drawing interface
- [x] Create toolbar with drawing tools
- [x] Add color picker for pen
- [x] Add width slider for stroke thickness
- [x] Show loading state during AI processing
- [x] Display turn history or status

## Testing
- [x] Write tests for room creation
- [x] Write tests for turn submission
- [x] Write tests for stroke validation
