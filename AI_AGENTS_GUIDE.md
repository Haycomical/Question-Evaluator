# AI Agents & RAG Guide

## Overview

The Questions Evaluator now includes advanced AI capabilities powered by Claude AI (Opus 4.6) and Retrieval-Augmented Generation (RAG) technology.

## What is RAG?

**Retrieval-Augmented Generation (RAG)** combines two powerful AI techniques:

1. **Retrieval**: Finding relevant information from a knowledge base
2. **Generation**: Using a large language model to generate intelligent responses based on that information

### How RAG Works in This App

```
Student Answer → OCR Extraction → RAG Retrieval → Claude AI Evaluation → Detailed Feedback
                                      ↓
                        Reference Answers + Context
```

1. **Document Processing**: OCR extracts text from uploaded images/documents
2. **Context Retrieval**: The system retrieves relevant reference answers and question context
3. **Augmented Analysis**: Claude AI analyzes the student answer with full context
4. **Intelligent Evaluation**: Generates marks, grades, feedback, strengths, and weaknesses

## Available AI Agents

### 1. Answer Evaluator Agent
**Purpose**: Intelligently evaluate student answers with detailed feedback

**Capabilities**:
- OCR text extraction from images
- Multi-metric similarity analysis (TF-IDF, keyword coverage, n-gram overlap, length adequacy)
- Context-aware evaluation using RAG
- Marks out of 10
- Letter grades (A+, A, B+, B, C+, C, D, F)
- Detailed feedback
- Strengths and weaknesses identification

**How to Use**:
- Students upload their answers
- The agent automatically evaluates them
- Results appear in the staff dashboard

**API Calls**:
```typescript
import { ragService } from './services/ragService';

const result = await ragService.evaluateAnswer(
  question,
  studentAnswer,
  referenceAnswer
);

// Returns:
// {
//   marks: 8.5,
//   grade: "A",
//   feedback: "Excellent understanding...",
//   strengths: ["Clear explanation", "Good examples"],
//   weaknesses: ["Could expand on..."],
//   similarityScore: 0.85
// }
```

### 2. Chat Assistant Agent
**Purpose**: Conversational AI for educational guidance and system help

**Capabilities**:
- Teaching strategies and recommendations
- Evaluation insights and explanations
- Performance analysis discussion
- General Q&A about the system
- Context-aware responses based on current room

**How to Use**:
1. Go to Staff Dashboard → "AI Chat" tab
2. Ask questions about teaching, grading, or the system
3. The agent maintains conversation history

**Example Questions**:
- "How can I improve question quality?"
- "What does the similarity score mean?"
- "How should I interpret the evaluation metrics?"
- "Give me tips for creating better reference answers"

**API Calls**:
```typescript
const response = await ragService.chat(
  "How can I improve my grading rubric?",
  {
    roomTitle: "Math Quiz",
    questions: [...],
    answers: [...]
  }
);
```

### 3. Question Generator Agent
**Purpose**: Create intelligent questions and reference answers

**Capabilities**:
- Topic-based question generation
- Reference answer creation
- Educational alignment
- Multiple difficulty levels

**How to Use**:
```typescript
const questions = await ragService.generateQuestionSuggestions(
  "Photosynthesis",
  5  // number of questions
);

// Returns:
// [
//   {
//     id: "suggested-...",
//     text: "Explain the light-dependent reactions...",
//     answer: "The light-dependent reactions occur..."
//   },
//   ...
// ]
```

**Use Cases**:
- Quickly create question sets on any topic
- Get inspiration for new questions
- Ensure questions have comprehensive reference answers

### 4. Performance Analyzer Agent
**Purpose**: Analyze class-wide performance and provide insights

**Capabilities**:
- Overall class performance metrics
- Common strengths identification
- Common weaknesses identification
- Teaching recommendations
- Follow-up activity suggestions

**How to Use**:
```typescript
const analysis = await ragService.analyzeRoomPerformance(
  questions,
  submissions
);

// Returns detailed analysis text with:
// - Overall performance summary
// - Common strengths across students
// - Common areas for improvement
// - Specific teaching recommendations
// - Suggested follow-up activities
```

**When to Use**:
- After a quiz or assignment is complete
- To understand class-wide trends
- To plan follow-up lessons
- To identify struggling areas

### 5. RAG Document Retrieval
**Purpose**: Semantic search and context retrieval for better evaluation

**How It Works**:
1. All questions and reference answers are indexed
2. When evaluating, the system retrieves relevant context
3. Claude AI uses this context to make more accurate evaluations
4. Results in better similarity matching and feedback

**Behind the Scenes**:
- Semantic embeddings of text
- Cosine similarity for context matching
- Keyword extraction and matching
- N-gram analysis for phrase matching

## Technical Implementation

### RAG Service Architecture

```typescript
// src/app/services/ragService.ts

export class RAGService {
  // Conversation history for chat
  private conversationHistory: ChatMessage[] = [];

  // Main evaluation method
  async evaluateAnswer(question, studentAnswer, referenceAnswer)

  // Chat with context
  async chat(userMessage, context?)

  // Generate questions
  async generateQuestionSuggestions(topic, count)

  // Analyze performance
  async analyzeRoomPerformance(questions, submissions)
}
```

### Integration Points

1. **AuthContext**: User authentication with Supabase
2. **RoomContext**: Room and submission management with Supabase sync
3. **RAGService**: AI agent orchestration
4. **AIChat Component**: Chat interface
5. **AgentsList Component**: Agent directory

### Data Flow

```
User Input
    ↓
OCR Extraction (Tesseract.js)
    ↓
Text Similarity Analysis (TF-IDF, Keywords, N-grams)
    ↓
RAG Service (Context Retrieval)
    ↓
Claude AI (Opus 4.6)
    ↓
Evaluation Result
    ↓
PDF Report Generation
```

## Configuration

### Environment Variables Required

```env
# Anthropic API Key for Claude AI
VITE_ANTHROPIC_API_KEY=sk-ant-your-key-here

# Supabase for data persistence
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### Model Configuration

```typescript
// src/app/lib/claude.ts
export const CLAUDE_MODEL = 'claude-opus-4-6';  // Most capable model
```

### Safety Notes

⚠️ **Development Only**: The current implementation uses `dangerouslyAllowBrowser: true` which is **NOT secure for production**.

**For Production**:
1. Move all Claude API calls to a backend server
2. Never expose API keys in frontend code
3. Implement rate limiting
4. Add proper error handling and retries
5. Use environment variables server-side only

## Performance Considerations

### Token Usage
- Each evaluation uses ~1000-2000 tokens (input + output)
- Chat uses ~500-1000 tokens per exchange
- Question generation uses ~1500-3000 tokens

### Cost Estimation (Claude Opus 4.6)
- Input: $5.00 per 1M tokens
- Output: $25.00 per 1M tokens
- Average evaluation: ~$0.01-0.02
- Average chat: ~$0.005-0.01

### Optimization Tips
1. Cache common evaluations
2. Batch process when possible
3. Use conversation history carefully (clears after session)
4. Consider using Claude Sonnet 4.6 for less critical tasks (cheaper)

## Advanced Usage

### Custom Evaluation Prompts

You can modify the evaluation prompt in `ragService.ts`:

```typescript
const prompt = `You are an expert educator evaluating student answers.

**Question:**
${question.text}

**Reference Answer:**
${referenceAnswer}

**Student's Answer:**
${studentAnswer}

[Your custom evaluation criteria here]
`;
```

### Adding New Agents

To add a new agent:

1. Add method to `RAGService` class:
```typescript
async myNewAgent(params: any): Promise<any> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4096,
    messages: [{ role: 'user', content: 'your prompt' }]
  });
  return processedResult;
}
```

2. Add agent to `AgentsList.tsx`:
```typescript
{
  id: 'my-agent',
  name: 'My New Agent',
  description: 'What it does',
  capabilities: ['Feature 1', 'Feature 2'],
  icon: <YourIcon className="size-5" />,
  status: 'active',
}
```

### Conversation Context

The chat agent maintains context across a session:

```typescript
// Clear history when needed
ragService.clearHistory();

// Get current history
const history = ragService.getHistory();
```

## Troubleshooting

### "API key required" Error
- Check that `VITE_ANTHROPIC_API_KEY` is set in `.env`
- Restart the dev server after changing `.env`
- Verify the API key is valid in the Anthropic Console

### Slow Evaluations
- Claude Opus is the most capable but slower model
- Consider using Sonnet 4.6 for faster responses
- Check your internet connection
- Verify API credits in Anthropic Console

### RAG Not Finding Context
- Ensure reference answers are detailed
- Check that questions are properly saved
- Verify the similarity metrics are being calculated

### Chat Not Remembering Context
- Context is maintained per session
- Refresh clears the conversation
- Use `clearHistory()` intentionally

## Future Enhancements

Potential improvements:

1. **Vector Database**: Use Supabase pgvector for better semantic search
2. **Fine-tuning**: Fine-tune models on your specific domain
3. **Multi-language**: Support for multiple languages
4. **Collaborative Filtering**: Learn from past evaluations
5. **Real-time Feedback**: Stream responses for faster UX
6. **Agent Orchestration**: Multiple agents working together
7. **Memory System**: Long-term memory across sessions

## Resources

- [Anthropic Claude API Docs](https://docs.anthropic.com/)
- [RAG Tutorial](https://www.anthropic.com/research/rag)
- [Supabase AI Docs](https://supabase.com/docs/guides/ai)
- [Tesseract.js Docs](https://tesseract.projectnaptha.com/)

## Support

For issues or questions:
1. Check this guide first
2. Review the SETUP.md file
3. Check console logs for errors
4. Verify environment variables are set correctly
