import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Bot, Brain, CheckCircle, FileText, MessageCircle, Sparkles } from 'lucide-react';

interface Agent {
  id: string;
  name: string;
  description: string;
  capabilities: string[];
  icon: React.ReactNode;
  status: 'active' | 'ready' | 'coming-soon';
}

const agents: Agent[] = [
  {
    id: 'evaluator',
    name: 'Answer Evaluator',
    description: 'Intelligently evaluates student answers using RAG and provides detailed feedback with marks, grades, strengths, and weaknesses.',
    capabilities: [
      'OCR text extraction from images',
      'Multi-metric similarity analysis',
      'Detailed feedback generation',
      'Grading with rubric adherence',
    ],
    icon: <CheckCircle className="size-5" />,
    status: 'active',
  },
  {
    id: 'chat-assistant',
    name: 'Chat Assistant',
    description: 'Conversational AI agent that helps with teaching strategies, evaluation insights, and system guidance.',
    capabilities: [
      'Educational guidance',
      'Teaching recommendations',
      'Performance analysis',
      'Q&A support',
    ],
    icon: <MessageCircle className="size-5" />,
    status: 'active',
  },
  {
    id: 'question-generator',
    name: 'Question Generator',
    description: 'Creates intelligent questions and reference answers on any topic using advanced language models.',
    capabilities: [
      'Topic-based question creation',
      'Reference answer generation',
      'Educational alignment',
      'Difficulty level customization',
    ],
    icon: <FileText className="size-5" />,
    status: 'active',
  },
  {
    id: 'performance-analyzer',
    name: 'Performance Analyzer',
    description: 'Analyzes class performance data to identify trends, strengths, and areas for improvement.',
    capabilities: [
      'Class-wide performance metrics',
      'Individual student insights',
      'Grade distribution analysis',
      'Teaching recommendations',
    ],
    icon: <Brain className="size-5" />,
    status: 'active',
  },
  {
    id: 'rag-retrieval',
    name: 'RAG Document Retrieval',
    description: 'Retrieval-Augmented Generation system that finds relevant context from questions and answers for better evaluation.',
    capabilities: [
      'Semantic search',
      'Context retrieval',
      'Reference matching',
      'Answer validation',
    ],
    icon: <Sparkles className="size-5" />,
    status: 'active',
  },
];

export function AgentsList() {
  const getStatusColor = (status: Agent['status']) => {
    switch (status) {
      case 'active':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'ready':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'coming-soon':
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  const getStatusText = (status: Agent['status']) => {
    switch (status) {
      case 'active':
        return 'Active';
      case 'ready':
        return 'Ready';
      case 'coming-soon':
        return 'Coming Soon';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-6">
        <Bot className="size-6 text-primary" />
        <div>
          <h2 className="font-semibold">AI Agents</h2>
          <p className="text-sm text-muted-foreground">
            Intelligent agents powered by Claude AI and RAG technology
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent) => (
          <Card key={agent.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    {agent.icon}
                  </div>
                  <div>
                    <CardTitle className="text-lg">{agent.name}</CardTitle>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={getStatusColor(agent.status)}
                >
                  {getStatusText(agent.status)}
                </Badge>
              </div>
              <CardDescription className="mt-2">{agent.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm font-medium">Capabilities:</p>
                <ul className="space-y-1">
                  {agent.capabilities.map((capability, index) => (
                    <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-1">•</span>
                      <span>{capability}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-6 bg-primary/5 border-primary/20">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            RAG Technology
          </CardTitle>
          <CardDescription>
            Retrieval-Augmented Generation (RAG) combines large language models with document retrieval
            for more accurate and context-aware evaluations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <h4 className="font-medium mb-1 text-sm">Retrieval</h4>
              <p className="text-sm text-muted-foreground">
                Finds relevant reference answers and context from the knowledge base
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-1 text-sm">Augmentation</h4>
              <p className="text-sm text-muted-foreground">
                Combines retrieved context with student answers for comprehensive analysis
              </p>
            </div>
            <div>
              <h4 className="font-medium mb-1 text-sm">Generation</h4>
              <p className="text-sm text-muted-foreground">
                Produces detailed evaluations with marks, feedback, and insights
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
