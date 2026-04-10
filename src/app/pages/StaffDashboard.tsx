import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { useRooms } from '../contexts/RoomContext';
import type { StudentSubmission } from '../contexts/RoomContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import {
  Plus, LogOut, Users, Eye, Copy, Check, Download,
  ScanText, BarChart3, Award, AlertTriangle, Loader2,
  ChevronDown, ChevronUp, Bot, Sparkles,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { toast } from 'sonner';
import { generateEvaluationPDF } from '../utils/pdfGenerator';
import type { EvaluationReportData, QuestionEvalData } from '../utils/pdfGenerator';
import { AIChat } from '../components/AIChat';
import { AgentsList } from '../components/AgentsList';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

// ─── Colour helpers ─────────────────────────────────────────────────────────────

function marksColor(marks: number) {
  if (marks >= 8) return 'text-green-400';
  if (marks >= 6) return 'text-lime-400';
  if (marks >= 4) return 'text-yellow-400';
  if (marks >= 2) return 'text-orange-400';
  return 'text-red-400';
}
function marksBg(marks: number) {
  if (marks >= 8) return 'bg-green-500/10 border-green-500/30 text-green-400';
  if (marks >= 6) return 'bg-lime-500/10 border-lime-500/30 text-lime-400';
  if (marks >= 4) return 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400';
  if (marks >= 2) return 'bg-orange-500/10 border-orange-500/30 text-orange-400';
  return 'bg-red-500/10 border-red-500/30 text-red-400';
}
function pctBar(pct: number) {
  if (pct >= 0.7) return 'bg-green-500';
  if (pct >= 0.4) return 'bg-yellow-500';
  return 'bg-red-500';
}

function MetricBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="font-mono">{Math.round(value * 100)}%</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${pctBar(value)}`}
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </div>
    </div>
  );
}

// ─── Component ──────────────────────────────────────────────────────────────────

export function StaffDashboard() {
  const { user, logout } = useAuth();
  const { getRoomsByStaff, getSubmissionsByRoom } = useRooms();
  const navigate = useNavigate();
  const [selectedRoomKey, setSelectedRoomKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedAnswers, setExpandedAnswers] = useState<Set<string>>(new Set());
  const [downloadingPdf, setDownloadingPdf] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('rooms');

  const rooms = user ? getRoomsByStaff(user.id) : [];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleCopyRoomKey = (roomKey: string) => {
    navigator.clipboard.writeText(roomKey);
    setCopiedKey(roomKey);
    toast.success('Room key copied!');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const selectedRoom = rooms.find((r) => r.roomKey === selectedRoomKey);
  const submissions = selectedRoomKey ? getSubmissionsByRoom(selectedRoomKey) : [];

  const toggleExpandAnswer = (key: string) => {
    setExpandedAnswers((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleDownloadPDF = async (submission: StudentSubmission) => {
    if (!selectedRoom) return;
    setDownloadingPdf(submission.id);
    try {
      const questions: QuestionEvalData[] = selectedRoom.questions.map((q, idx) => {
        const ans = submission.answers.find((a) => a.questionId === q.id);
        return {
          questionNumber: idx + 1,
          totalQuestions: selectedRoom.questions.length,
          questionText: q.text,
          staffAnswer: q.answer,
          studentExtractedText: ans?.extractedText ?? null,
          studentFileName: ans?.fileName ?? '(not submitted)',
          studentFileData: ans?.isImage ? (ans.fileData ?? null) : null,
          isImage: ans?.isImage ?? false,
          cosineSimilarity: ans?.cosineSimilarity ?? 0,
          keywordCoverage: ans?.keywordCoverage ?? 0,
          bigramOverlap: ans?.bigramOverlap ?? 0,
          lengthAdequacy: ans?.lengthAdequacy ?? 0,
          overall: ans?.similarityScore ?? 0,
          marks: ans?.marks ?? 0,
          grade: ans?.grade ?? 'F',
          feedback: ans?.feedback ?? 'No submission.',
          strengths: ans?.strengths ?? [],
          weaknesses: ans?.weaknesses ?? ['No submission received'],
        };
      });

      const reportData: EvaluationReportData = {
        roomTitle: selectedRoom.title,
        roomKey: selectedRoom.roomKey,
        staffName: selectedRoom.staffName,
        studentName: submission.studentName,
        questions,
      };

      await generateEvaluationPDF(reportData);
      toast.success(`PDF for ${submission.studentName} downloaded!`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF.');
    } finally {
      setDownloadingPdf(null);
    }
  };

  // ─── Room score stats ──────────────────────────────────────────────────────────

  const getRoomStats = (roomKey: string) => {
    const subs = getSubmissionsByRoom(roomKey);
    if (subs.length === 0) return null;
    const evaluated = subs.filter((s) => s.answers.length > 0);
    if (evaluated.length === 0) return null;
    const avg =
      evaluated.reduce((sum, s) => {
        const total = s.answers.reduce((a, b) => a + b.marks, 0);
        return sum + total / Math.max(s.answers.length, 1);
      }, 0) / evaluated.length;
    return { avg, count: subs.length };
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="mb-1">Staff Dashboard</h1>
            <p className="text-sm text-muted-foreground">Welcome, {user?.name}</p>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="size-4 mr-2" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="rooms">
              <Users className="size-4 mr-2" />
              My Rooms
            </TabsTrigger>
            <TabsTrigger value="ai-chat">
              <Bot className="size-4 mr-2" />
              AI Chat
            </TabsTrigger>
            <TabsTrigger value="agents">
              <Sparkles className="size-4 mr-2" />
              AI Agents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="rooms" className="mt-0">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2>My Rooms</h2>
                <p className="text-sm text-muted-foreground">Manage your question rooms</p>
              </div>
              <Button onClick={() => navigate('/staff/create-room')}>
                <Plus className="size-4 mr-2" />
                Create Room
              </Button>
            </div>

        {rooms.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Users className="size-12 text-muted-foreground mb-4" />
              <h3 className="mb-2">No rooms yet</h3>
              <p className="text-sm text-muted-foreground mb-4 text-center">
                Create your first room to start evaluating student responses
              </p>
              <Button onClick={() => navigate('/staff/create-room')}>
                <Plus className="size-4 mr-2" />
                Create Room
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => {
              const stats = getRoomStats(room.roomKey);
              return (
                <Card key={room.id} className="hover:border-primary/50 transition-colors">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="mb-2">{room.title}</CardTitle>
                        <CardDescription>
                          Created {format(new Date(room.createdAt), 'MMM dd, yyyy')}
                        </CardDescription>
                      </div>
                      <Badge variant="secondary">{room.questions.length} Q's</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-muted px-3 py-2 rounded text-sm">
                        {room.roomKey}
                      </code>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopyRoomKey(room.roomKey)}
                      >
                        {copiedKey === room.roomKey ? (
                          <Check className="size-4" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                      </Button>
                    </div>

                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="size-4" />
                      <span>{getSubmissionsByRoom(room.roomKey).length} student submissions</span>
                      {stats && (
                        <span className={`ml-auto text-xs font-mono ${marksColor(stats.avg)}`}>
                          avg {stats.avg.toFixed(1)}/10
                        </span>
                      )}
                    </div>

                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setSelectedRoomKey(room.roomKey)}
                    >
                      <Eye className="size-4 mr-2" />
                      View Submissions
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
          </TabsContent>

          <TabsContent value="ai-chat" className="mt-0">
            <div className="max-w-4xl mx-auto h-[calc(100vh-250px)]">
              <AIChat context={{ roomTitle: 'All Rooms' }} />
            </div>
          </TabsContent>

          <TabsContent value="agents" className="mt-0">
            <AgentsList />
          </TabsContent>
        </Tabs>
      </main>

      {/* Submissions Dialog */}
      <Dialog open={!!selectedRoomKey} onOpenChange={() => setSelectedRoomKey(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedRoom?.title}</DialogTitle>
            <DialogDescription>
              Student submissions · Room {selectedRoomKey} · {submissions.length} student(s)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {submissions.length === 0 ? (
              <div className="text-center py-10">
                <Users className="size-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No submissions yet</p>
              </div>
            ) : (
              submissions.map((submission) => {
                const totalMarks = submission.answers.reduce((s, a) => s + a.marks, 0);
                const maxMarks = (selectedRoom?.questions.length ?? 0) * 10;
                const avgMarks =
                  submission.answers.length > 0
                    ? totalMarks / submission.answers.length
                    : 0;

                return (
                  <Card key={submission.id} className="border-border">
                    {/* Student Header */}
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            {submission.studentName}
                            {submission.answers.length === selectedRoom?.questions.length && (
                              <Badge className="bg-green-500/10 border-green-500/30 text-green-400 text-xs">
                                Complete
                              </Badge>
                            )}
                          </CardTitle>
                          <CardDescription>
                            {submission.answers.length} / {selectedRoom?.questions.length ?? 0} questions answered
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className={`text-lg font-mono font-bold ${marksColor(avgMarks)}`}>
                              {totalMarks.toFixed(1)}/{maxMarks}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {Math.round((totalMarks / Math.max(maxMarks, 1)) * 100)}%
                            </p>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => handleDownloadPDF(submission)}
                            disabled={downloadingPdf === submission.id}
                          >
                            {downloadingPdf === submission.id ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Download className="size-4" />
                            )}
                          </Button>
                        </div>
                      </div>

                      {/* Score bar */}
                      {submission.answers.length > 0 && (
                        <div className="mt-2 flex gap-1.5 flex-wrap">
                          {selectedRoom?.questions.map((q, idx) => {
                            const ans = submission.answers.find((a) => a.questionId === q.id);
                            return (
                              <div
                                key={q.id}
                                className={`text-xs px-2 py-0.5 rounded border ${ans ? marksBg(ans.marks) : 'bg-muted border-border text-muted-foreground'}`}
                              >
                                Q{idx + 1}: {ans ? `${ans.marks.toFixed(1)}/10` : '—'}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardHeader>

                    {/* Per-question answers */}
                    <CardContent className="space-y-4">
                      {selectedRoom?.questions.map((question, idx) => {
                        const answer = submission.answers.find(
                          (a) => a.questionId === question.id
                        );
                        const expandKey = `${submission.id}-${question.id}`;
                        const isExpanded = expandedAnswers.has(expandKey);

                        return (
                          <div key={question.id} className="border border-border rounded-lg overflow-hidden">
                            {/* Question row header */}
                            <div className="flex items-center justify-between px-4 py-3 bg-muted/30">
                              <div className="flex items-center gap-3">
                                <span className="text-xs font-bold text-muted-foreground">Q{idx + 1}</span>
                                <p className="text-sm line-clamp-1">{question.text}</p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {answer ? (
                                  <Badge className={`border text-xs ${marksBg(answer.marks)}`}>
                                    <Award className="size-3 mr-1" />
                                    {answer.marks.toFixed(1)}/10 · {answer.grade}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-xs">Not submitted</Badge>
                                )}
                                {answer && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0"
                                    onClick={() => toggleExpandAnswer(expandKey)}
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="size-3" />
                                    ) : (
                                      <ChevronDown className="size-3" />
                                    )}
                                  </Button>
                                )}
                              </div>
                            </div>

                            {/* Expanded detail */}
                            {isExpanded && answer && (
                              <div className="px-4 py-4 space-y-4 border-t border-border">
                                {/* Staff answer */}
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1 font-medium">
                                    Expected Answer (Staff):
                                  </p>
                                  <div className="bg-muted/40 rounded p-3 text-sm border border-border">
                                    {question.answer}
                                  </div>
                                </div>

                                {/* OCR Text */}
                                <div>
                                  <p className="text-xs text-muted-foreground mb-1 font-medium flex items-center gap-1">
                                    <ScanText className="size-3" /> Student Answer (OCR Text):
                                  </p>
                                  {answer.extractedText ? (
                                    <div className="bg-primary/5 border border-primary/20 rounded p-3 text-sm max-h-32 overflow-y-auto">
                                      {answer.extractedText}
                                    </div>
                                  ) : (
                                    <div className="flex items-start gap-2 text-xs text-yellow-400 bg-yellow-500/10 rounded p-2">
                                      <AlertTriangle className="size-3 shrink-0 mt-0.5" />
                                      <span>No text extracted — student submitted a non-supported file format.</span>
                                    </div>
                                  )}
                                </div>

                                {/* Uploaded image */}
                                {answer.isImage && answer.fileData && (
                                  <div>
                                    <p className="text-xs text-muted-foreground mb-1 font-medium">
                                      Student Document Image:
                                    </p>
                                    <img
                                      src={answer.fileData}
                                      alt="Student submission"
                                      className="max-h-48 rounded border border-border object-contain"
                                    />
                                  </div>
                                )}

                                {/* Similarity Metrics */}
                                <div>
                                  <p className="text-xs text-muted-foreground mb-2 font-medium flex items-center gap-1">
                                    <BarChart3 className="size-3" /> Similarity Analysis:
                                  </p>
                                  <div className="space-y-2.5">
                                    <MetricBar label="Semantic (TF-IDF Cosine)" value={answer.cosineSimilarity} />
                                    <MetricBar label="Keyword Coverage" value={answer.keywordCoverage} />
                                    <MetricBar label="N-gram Overlap (Bigram)" value={answer.bigramOverlap} />
                                    <MetricBar label="Length Adequacy" value={answer.lengthAdequacy} />
                                  </div>
                                  <div className="mt-3 flex gap-2 items-center">
                                    <span className="text-xs text-muted-foreground">Overall similarity:</span>
                                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${pctBar(answer.similarityScore)}`}
                                        style={{ width: `${Math.round(answer.similarityScore * 100)}%` }}
                                      />
                                    </div>
                                    <span className={`text-xs font-mono font-bold ${marksColor(answer.marks)}`}>
                                      {Math.round(answer.similarityScore * 100)}%
                                    </span>
                                  </div>
                                </div>

                                {/* Feedback */}
                                <div className="bg-muted/30 rounded p-3 text-sm border border-border">
                                  <p className="text-xs text-muted-foreground mb-1">AI Feedback:</p>
                                  <p>{answer.feedback}</p>
                                </div>

                                {/* Strengths & Weaknesses */}
                                {answer.strengths.length > 0 && (
                                  <div>
                                    <p className="text-xs text-green-400 mb-1">Strengths:</p>
                                    {answer.strengths.map((s, i) => (
                                      <p key={i} className="text-xs text-muted-foreground">• {s}</p>
                                    ))}
                                  </div>
                                )}
                                {answer.weaknesses.length > 0 && (
                                  <div>
                                    <p className="text-xs text-orange-400 mb-1">Areas for Improvement:</p>
                                    {answer.weaknesses.map((w, i) => (
                                      <p key={i} className="text-xs text-muted-foreground">• {w}</p>
                                    ))}
                                  </div>
                                )}

                                <p className="text-xs text-muted-foreground">
                                  Submitted: {format(new Date(answer.submittedAt), 'MMM dd, yyyy HH:mm')}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
