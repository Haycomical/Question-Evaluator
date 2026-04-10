# Questions Evaluator - Setup Guide

## Overview

This application is a questions evaluator with two user profiles (staff and student) that includes:
- Staff can create rooms with unique 6-digit room keys
- Staff upload questions and reference answers
- Students enter room keys and upload documents sequentially for each question
- OCR text extraction using Tesseract.js
- AI-powered answer evaluation using Claude AI and RAG
- Comprehensive PDF report generation
- Real-time AI chat assistant
- Multiple AI agents for different tasks

## Prerequisites

- Node.js 18+ and pnpm
- Supabase account (free tier works)
- Anthropic API key (Claude AI)

## Installation Steps

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Set Up Supabase

#### Create a Supabase Project

1. Go to [https://app.supabase.com/](https://app.supabase.com/)
2. Create a new project
3. Wait for the project to be ready

#### Run the Database Schema

Go to your Supabase project → SQL Editor → New query, and run:

```sql
-- Create users table
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('staff', 'student')),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create rooms table
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  room_key TEXT NOT NULL UNIQUE,
  staff_id TEXT NOT NULL REFERENCES users(id),
  staff_name TEXT NOT NULL,
  title TEXT NOT NULL,
  questions JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create submissions table
CREATE TABLE submissions (
  id TEXT PRIMARY KEY,
  room_key TEXT NOT NULL REFERENCES rooms(room_key),
  student_id TEXT NOT NULL REFERENCES users(id),
  student_name TEXT NOT NULL,
  answers JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX idx_rooms_staff_id ON rooms(staff_id);
CREATE INDEX idx_rooms_room_key ON rooms(room_key);
CREATE INDEX idx_submissions_room_key ON submissions(room_key);
CREATE INDEX idx_submissions_student_id ON submissions(student_id);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users
CREATE POLICY "Users can read their own data"
  ON users FOR SELECT
  USING (auth.uid()::TEXT = id);

CREATE POLICY "Users can update their own data"
  ON users FOR UPDATE
  USING (auth.uid()::TEXT = id);

-- RLS Policies for rooms
CREATE POLICY "Staff can create rooms"
  ON rooms FOR INSERT
  WITH CHECK (auth.uid()::TEXT = staff_id);

CREATE POLICY "Staff can read their own rooms"
  ON rooms FOR SELECT
  USING (auth.uid()::TEXT = staff_id);

CREATE POLICY "Students can read rooms they have access to"
  ON rooms FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM submissions
      WHERE submissions.room_key = rooms.room_key
      AND submissions.student_id = auth.uid()::TEXT
    )
  );

-- RLS Policies for submissions
CREATE POLICY "Students can create submissions"
  ON submissions FOR INSERT
  WITH CHECK (auth.uid()::TEXT = student_id);

CREATE POLICY "Students can read their own submissions"
  ON submissions FOR SELECT
  USING (auth.uid()::TEXT = student_id);

CREATE POLICY "Students can update their own submissions"
  ON submissions FOR UPDATE
  USING (auth.uid()::TEXT = student_id);

CREATE POLICY "Staff can read submissions for their rooms"
  ON submissions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM rooms
      WHERE rooms.room_key = submissions.room_key
      AND rooms.staff_id = auth.uid()::TEXT
    )
  );
```

#### Get Supabase Credentials

1. Go to Project Settings → API
2. Copy your:
   - Project URL (e.g., `https://xxxxx.supabase.co`)
   - `anon` `public` API key

### 3. Get Anthropic API Key

1. Go to [https://console.anthropic.com/](https://console.anthropic.com/)
2. Sign up or log in
3. Go to API Keys
4. Create a new API key
5. Copy the key (starts with `sk-ant-...`)

### 4. Configure Environment Variables

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and add your credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   VITE_ANTHROPIC_API_KEY=sk-ant-your-key-here
   ```

### 5. Run the Application

```bash
# The Vite dev server should already be running
# If not, the build command is:
pnpm build
```

The application will be available in the preview panel.

## Features

### 1. Authentication
- Staff and student login with Supabase Auth
- Consistent user IDs to fix the login issue
- Fallback to localStorage for demo mode

### 2. Room Management
- Staff create rooms with questions and reference answers
- Unique 6-digit room keys for students to join
- All room data synced to Supabase

### 3. Answer Evaluation
- **OCR with Tesseract.js**: Extract text from images and documents
- **4-Metric Similarity Analysis**:
  - TF-IDF Cosine Similarity
  - Keyword Coverage
  - Bigram Overlap
  - Length Adequacy
- **AI-Powered Evaluation**: Claude AI with RAG for intelligent grading

### 4. AI Agents

The application includes multiple AI agents:

1. **Answer Evaluator**
   - Uses RAG (Retrieval-Augmented Generation)
   - Provides marks out of 10
   - Assigns letter grades (A+, A, B+, etc.)
   - Detailed feedback with strengths and weaknesses

2. **Chat Assistant**
   - Educational guidance
   - Teaching recommendations
   - Performance analysis
   - Q&A support

3. **Question Generator**
   - Creates questions on any topic
   - Generates reference answers
   - Customizable difficulty levels

4. **Performance Analyzer**
   - Class-wide performance metrics
   - Individual student insights
   - Grade distribution analysis
   - Teaching recommendations

5. **RAG Document Retrieval**
   - Semantic search through questions and answers
   - Context-aware evaluation
   - Reference matching

### 5. PDF Reports
- Comprehensive evaluation reports
- Includes questions, answers, images, and marks
- Detailed breakdown of similarity metrics
- Feedback and improvement areas

## Usage

### For Staff:

1. **Login**: Use any email with "staff" role
2. **Create Room**: Add a title and questions with reference answers
3. **Share Room Key**: Give the 6-digit key to students
4. **View Submissions**: See all student answers with AI evaluations
5. **Download Reports**: Generate PDF reports for each student
6. **Use AI Chat**: Ask the AI assistant for teaching help
7. **View AI Agents**: See all available AI agents and their capabilities

### For Students:

1. **Login**: Use any email with "student" role
2. **Enter Room Key**: Join a room using the 6-digit code
3. **Answer Questions**: Upload documents for each question
4. **Get Evaluated**: AI evaluates answers with OCR and similarity analysis
5. **View Results**: See marks, grades, and detailed feedback

## Troubleshooting

### Login Issue (Fixed)
**Problem**: Staff couldn't see their rooms after logging in a second time.  
**Solution**: User IDs are now consistent based on email and role, so the same user gets the same ID every time.

### Supabase Connection
If Supabase is not connected, the app falls back to localStorage. To enable Supabase:
1. Ensure environment variables are set correctly
2. Check that the database schema is created
3. Verify RLS policies are enabled

### Claude API
If you see "API key required" errors:
1. Make sure `VITE_ANTHROPIC_API_KEY` is set in `.env`
2. Verify the API key is valid
3. Check that you have API credits in your Anthropic account

## Architecture

### Frontend
- React 18 with TypeScript
- React Router for navigation
- Tailwind CSS for styling
- shadcn/ui components

### Data Layer
- Supabase for PostgreSQL database
- Supabase Auth for authentication
- Real-time sync between Supabase and localStorage

### AI/ML Services
- **Tesseract.js**: OCR for text extraction from images
- **Claude API (Opus 4.6)**: Advanced language model for evaluation
- **RAG Service**: Retrieval-Augmented Generation for context-aware evaluation
- **TF-IDF**: Text similarity analysis
- **Custom Metrics**: Multi-metric evaluation engine

### Key Files
- `/src/app/lib/supabase.ts` - Supabase client configuration
- `/src/app/lib/claude.ts` - Claude AI client configuration  
- `/src/app/services/ragService.ts` - RAG service with all AI agents
- `/src/app/contexts/AuthContext.tsx` - Authentication with Supabase
- `/src/app/contexts/RoomContext.tsx` - Room management with Supabase sync
- `/src/app/components/AIChat.tsx` - Chat interface for AI assistant
- `/src/app/components/AgentsList.tsx` - List of available AI agents

## Security Notes

⚠️ **Important**: The current implementation uses `dangerouslyAllowBrowser: true` for the Claude API client. This is **ONLY for development**. In production:

1. Move Claude API calls to a backend server
2. Use environment variables server-side only
3. Never expose API keys in the frontend
4. Implement proper authentication and authorization

## License

This is a demo application. Modify as needed for your use case.
