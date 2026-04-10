import { claude, CLAUDE_MODEL } from '../lib/claude';
import { Question, AnswerData } from '../contexts/RoomContext';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface RAGEvaluationResult {
  marks: number;
  grade: string;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  similarityScore: number;
}

/**
 * RAG Service for intelligent answer evaluation using Claude AI
 */
export class RAGService {
  private conversationHistory: ChatMessage[] = [];

  /**
   * Evaluate student answer using RAG with Claude AI
   */
  async evaluateAnswer(
    question: Question,
    studentAnswer: string,
    referenceAnswer: string
  ): Promise<RAGEvaluationResult> {
    try {
      const prompt = `You are an expert educator evaluating student answers.

**Question:**
${question.text}

**Reference Answer:**
${referenceAnswer}

**Student's Answer:**
${studentAnswer}

Please evaluate the student's answer and provide:
1. A mark out of 10
2. A grade (A+, A, B+, B, C+, C, D, F)
3. Detailed feedback explaining the score
4. At least 2-3 strengths of the answer
5. At least 2-3 weaknesses or areas for improvement
6. A similarity score (0-1) indicating how well the answer matches the reference

Respond in the following JSON format:
{
  "marks": <number 0-10>,
  "grade": "<grade>",
  "feedback": "<detailed feedback>",
  "strengths": ["<strength 1>", "<strength 2>", ...],
  "weaknesses": ["<weakness 1>", "<weakness 2>", ...],
  "similarityScore": <number 0-1>
}`;

      const response = await claude.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const textContent = response.content.find((block) => block.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      // Extract JSON from response
      const jsonMatch = textContent.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Could not parse evaluation result');
      }

      const result = JSON.parse(jsonMatch[0]) as RAGEvaluationResult;
      return result;
    } catch (error) {
      console.error('RAG evaluation error:', error);
      // Fallback to basic evaluation
      return {
        marks: 5,
        grade: 'C',
        feedback: 'Evaluation failed. Using basic scoring.',
        strengths: ['Answer provided'],
        weaknesses: ['Could not perform detailed evaluation'],
        similarityScore: 0.5,
      };
    }
  }

  /**
   * Chat with AI agent about evaluations, questions, or general help
   */
  async chat(userMessage: string, context?: {
    questions?: Question[];
    answers?: AnswerData[];
    roomTitle?: string;
  }): Promise<string> {
    try {
      let systemPrompt = `You are an intelligent educational assistant for the Questions Evaluator system. You can help with:
- Explaining evaluation criteria and grading
- Answering questions about student performance
- Providing teaching tips and recommendations
- Helping with question creation
- Analyzing patterns in student answers`;

      if (context) {
        if (context.roomTitle) {
          systemPrompt += `\n\nCurrent room: ${context.roomTitle}`;
        }
        if (context.questions && context.questions.length > 0) {
          systemPrompt += `\n\nQuestions in this room:\n${context.questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n')}`;
        }
        if (context.answers && context.answers.length > 0) {
          systemPrompt += `\n\nStudent submissions: ${context.answers.length} answer(s) submitted`;
        }
      }

      // Add user message to history
      this.conversationHistory.push({
        role: 'user',
        content: userMessage,
      });

      const messages: { role: 'user' | 'assistant'; content: string }[] = [
        ...this.conversationHistory,
      ];

      const response = await claude.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4096,
        system: systemPrompt,
        messages,
      });

      const textContent = response.content.find((block) => block.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      const assistantMessage = textContent.text;

      // Add assistant response to history
      this.conversationHistory.push({
        role: 'assistant',
        content: assistantMessage,
      });

      return assistantMessage;
    } catch (error) {
      console.error('Chat error:', error);
      return 'Sorry, I encountered an error processing your message. Please try again.';
    }
  }

  /**
   * Generate intelligent suggestions for questions
   */
  async generateQuestionSuggestions(topic: string, count: number = 5): Promise<Question[]> {
    try {
      const prompt = `Generate ${count} educational questions about "${topic}".
For each question, provide both the question text and a detailed reference answer.

Respond in the following JSON format:
{
  "questions": [
    {
      "text": "<question text>",
      "answer": "<detailed reference answer>"
    },
    ...
  ]
}`;

      const response = await claude.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const textContent = response.content.find((block) => block.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      const jsonMatch = textContent.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Could not parse question suggestions');
      }

      const result = JSON.parse(jsonMatch[0]) as { questions: { text: string; answer: string }[] };

      return result.questions.map((q, i) => ({
        id: `suggested-${Date.now()}-${i}`,
        text: q.text,
        answer: q.answer,
      }));
    } catch (error) {
      console.error('Question generation error:', error);
      return [];
    }
  }

  /**
   * Analyze all submissions for a room and provide insights
   */
  async analyzeRoomPerformance(
    questions: Question[],
    submissions: AnswerData[]
  ): Promise<string> {
    try {
      const avgMarks = submissions.reduce((sum, s) => sum + s.marks, 0) / submissions.length;
      const gradeDistribution = submissions.reduce((acc, s) => {
        acc[s.grade] = (acc[s.grade] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const prompt = `Analyze the following class performance data:

**Questions:**
${questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n')}

**Performance Summary:**
- Total submissions: ${submissions.length}
- Average marks: ${avgMarks.toFixed(2)}/10
- Grade distribution: ${Object.entries(gradeDistribution).map(([grade, count]) => `${grade}: ${count}`).join(', ')}

**Individual Scores:**
${submissions.map((s, i) => `Student ${i + 1}: ${s.marks}/10 (${s.grade})`).join('\n')}

Provide:
1. Overall class performance analysis
2. Common strengths across submissions
3. Common areas for improvement
4. Teaching recommendations
5. Suggestions for follow-up activities

Provide a detailed analysis in a clear, formatted response.`;

      const response = await claude.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const textContent = response.content.find((block) => block.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text response from Claude');
      }

      return textContent.text;
    } catch (error) {
      console.error('Performance analysis error:', error);
      return 'Could not generate performance analysis. Please try again later.';
    }
  }

  /**
   * Clear conversation history
   */
  clearHistory(): void {
    this.conversationHistory = [];
  }

  /**
   * Get conversation history
   */
  getHistory(): ChatMessage[] {
    return [...this.conversationHistory];
  }
}

// Export singleton instance
export const ragService = new RAGService();
