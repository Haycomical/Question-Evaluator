import { useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { useRooms } from '../contexts/RoomContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import {
  ArrowLeft, Upload, Check, FileText, Loader2, Download,
  Eye, AlertTriangle, ScanText, BarChart3, Award,
} from 'lucide-react';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { processUploadedFile } from '../utils/ocrService';
import { computeSimilarity } from '../utils/textSimilarity';
import { generateEvaluationPDF } from '../utils/pdfGenerator';
import type { EvaluationReportData, QuestionEvalData } from '../utils/pdfGenerator';

// ─── Colour helpers ──────────────────────────────────────────────────────────────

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
function pctBg(pct: number) {
  if (pct >= 0.7) return 'bg-green-500';
  if (pct >= 0.4) return 'bg-yellow-500';
  return 'bg-red-500';
}

// ─── Sub-components ─────────────────────────────────────────────────────────────

function MetricBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="font-mono">{Math.round(value * 100)}%</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${pctBg(value)}`}
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────

export function StudentRoom() {
  const { roomKey } = useParams<{ roomKey: string }>();
  const { user } = useAuth();
  const { getRoom, submitAnswer, getSubmissionsByRoom } = useRooms();
  const navigate = useNavigate();
  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const room = roomKey ? getRoom(roomKey) : undefined;
  const submissions = roomKey && user ? getSubmissionsByRoom(roomKey) : [];
  const mySubmission = submissions.find((sub) => sub.studentId === user?.id);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [ocrProgress, setOcrProgress] = useState<{ pct: number; status: string } | null>(null);
  const [selectedFileNames, setSelectedFileNames] = useState<{ [key: string]: string }>({});
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [expandedResult, setExpandedResult] = useState<string | null>(null);

  if (!room) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Room Not Found</CardTitle>
            <CardDescription>The room key is invalid or the room has been deleted.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate('/student')} className="w-full">
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentQuestion = room.questions[currentQuestionIndex];
  const currentAnswer = mySubmission?.answers.find(
    (a) => a.questionId === currentQuestion.id
  );
  const isAnswered = !!currentAnswer;
  const answeredCount = mySubmission?.answers.length ?? 0;
  const progress = (answeredCount / room.questions.length) * 100;
  const allAnswered = answeredCount === room.questions.length;

  // ─── File upload + OCR + similarity ──────────────────────────────────────────

  const handleFileSelect = (questionId: string) => {
    const file = fileInputRefs.current[questionId]?.files?.[0];
    if (file) {
      setSelectedFileNames((prev) => ({ ...prev, [questionId]: file.name }));
    }
  };

  const handleSubmitAnswer = async (questionId: string) => {
    const fileInput = fileInputRefs.current[questionId];
    const file = fileInput?.files?.[0];

    if (!file) {
      toast.error('Please select a file first');
      return;
    }
    if (!user || !roomKey) {
      toast.error('You must be logged in');
      return;
    }

    // Find staff answer for this question
    const question = room.questions.find((q) => q.id === questionId);
    if (!question) return;

    setOcrProgress({ pct: 0, status: 'Reading file…' });

    try {
      // 1. Read as data URL
      const fileDataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // 2. OCR / text extraction
      setOcrProgress({ pct: 5, status: 'Starting text recognition…' });
      const ocrResult = await processUploadedFile(file, fileDataUrl, (pct, status) => {
        setOcrProgress({ pct, status });
      });

      if (!ocrResult.supported) {
        toast.warning(ocrResult.errorMessage ?? 'File type not supported for evaluation');
      }

      // 3. Similarity + marks
      setOcrProgress({ pct: 95, status: 'Computing similarity…' });
      const sim = computeSimilarity(ocrResult.text, question.answer);

      // 4. Store
      submitAnswer(
        roomKey,
        questionId,
        file.name,
        fileDataUrl,
        user.id,
        user.name,
        ocrResult.isImage,
        ocrResult.text,
        sim.overall,
        sim.cosineSimilarity,
        sim.keywordCoverage,
        sim.bigramOverlap,
        sim.lengthAdequacy,
        sim.marks,
        sim.grade,
        sim.feedback,
        sim.strengths,
        sim.weaknesses
      );

      setOcrProgress(null);
      toast.success('Answer submitted and evaluated!');

      // Move to next unanswered question
      if (currentQuestionIndex < room.questions.length - 1) {
        setCurrentQuestionIndex(currentQuestionIndex + 1);
      }
    } catch (err) {
      console.error(err);
      setOcrProgress(null);
      toast.error('Processing failed. Please try again.');
    }
  };

  // ─── PDF download ────────────────────────────────────────────────────────────

  const handleDownloadPDF = async () => {
    if (!mySubmission) return;
    setDownloadingPdf(true);
    try {
      const questions: QuestionEvalData[] = room.questions.map((q, idx) => {
        const ans = mySubmission.answers.find((a) => a.questionId === q.id);
        return {
          questionNumber: idx + 1,
          totalQuestions: room.questions.length,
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
        roomTitle: room.title,
        roomKey: room.roomKey,
        staffName: room.staffName,
        studentName: mySubmission.studentName,
        questions,
      };

      await generateEvaluationPDF(reportData);
      toast.success('PDF downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate('/student')}>
            <ArrowLeft className="size-4 mr-2" />
            Back
          </Button>
          <div className="flex-1">
            <h1>{room.title}</h1>
            <p className="text-sm text-muted-foreground">
              Created by {room.staffName} · Room Key: {room.roomKey}
            </p>
          </div>
          {allAnswered && (
            <Button onClick={handleDownloadPDF} disabled={downloadingPdf}>
              {downloadingPdf ? (
                <Loader2 className="size-4 mr-2 animate-spin" />
              ) : (
                <Download className="size-4 mr-2" />
              )}
              Download PDF Report
            </Button>
          )}
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Progress */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Overall Progress</span>
                <span>{answeredCount} of {room.questions.length} answered</span>
              </div>
              <Progress value={progress} className="h-2" />
              {mySubmission && (
                <div className="flex gap-2 pt-1 flex-wrap">
                  {room.questions.map((q) => {
                    const ans = mySubmission.answers.find((a) => a.questionId === q.id);
                    if (!ans) return null;
                    return (
                      <div key={q.id} className={`text-xs px-2 py-0.5 rounded border ${marksBg(ans.marks)}`}>
                        Q{room.questions.indexOf(q) + 1}: {ans.marks.toFixed(1)}/10
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Question Navigation */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
          {room.questions.map((question, index) => {
            const ans = mySubmission?.answers.find((a) => a.questionId === question.id);
            return (
              <Button
                key={question.id}
                variant={currentQuestionIndex === index ? 'default' : 'outline'}
                size="sm"
                onClick={() => setCurrentQuestionIndex(index)}
                className="relative shrink-0"
              >
                Q{index + 1}
                {ans && <Check className="size-3 ml-1 text-green-400" />}
                {ans && (
                  <span className={`ml-1 text-xs ${marksColor(ans.marks)}`}>
                    {ans.marks.toFixed(1)}
                  </span>
                )}
              </Button>
            );
          })}
        </div>

        {/* Current Question Card */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle>Question {currentQuestionIndex + 1}</CardTitle>
                <CardDescription>Upload your handwritten or typed answer</CardDescription>
              </div>
              {isAnswered && currentAnswer && (
                <Badge className={`border ${marksBg(currentAnswer.marks)}`}>
                  <Award className="size-3 mr-1" />
                  {currentAnswer.marks.toFixed(1)}/10 · {currentAnswer.grade}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Question Text */}
            <div className="bg-muted/50 rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground mb-1">Question:</p>
              <p>{currentQuestion.text}</p>
            </div>

            {/* OCR Progress */}
            {ocrProgress && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm text-primary">
                  <Loader2 className="size-4 animate-spin" />
                  <span>{ocrProgress.status}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Processing…</span>
                    <span>{ocrProgress.pct}%</span>
                  </div>
                  <Progress value={ocrProgress.pct} className="h-1.5" />
                </div>
                <p className="text-xs text-muted-foreground">
                  <ScanText className="size-3 inline mr-1" />
                  Tesseract OCR is recognizing text from your document…
                </p>
              </div>
            )}

            {/* Upload Area */}
            {!ocrProgress && (
              <div className="border-2 border-dashed border-border rounded-lg p-6">
                <div className="text-center space-y-4">
                  <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <Upload className="size-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="mb-1">Upload Your Answer</h3>
                    <p className="text-sm text-muted-foreground">
                      Image files (JPG, PNG) recommended for handwriting recognition
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Also supports TXT · PDF/DOC not supported for auto-evaluation
                    </p>
                  </div>

                  {selectedFileNames[currentQuestion.id] && (
                    <div className="bg-muted/50 rounded px-3 py-2 text-sm flex items-center gap-2 justify-center">
                      <FileText className="size-4 text-muted-foreground" />
                      <span>{selectedFileNames[currentQuestion.id]}</span>
                    </div>
                  )}

                  <input
                    ref={(el) => { fileInputRefs.current[currentQuestion.id] = el; }}
                    type="file"
                    accept=".txt,.jpg,.jpeg,.png,.bmp,.gif,.webp,.tiff"
                    className="hidden"
                    id={`file-${currentQuestion.id}`}
                    onChange={() => handleFileSelect(currentQuestion.id)}
                  />
                  <div className="flex gap-2 justify-center">
                    <Button
                      variant="outline"
                      onClick={() => fileInputRefs.current[currentQuestion.id]?.click()}
                    >
                      <FileText className="size-4 mr-2" />
                      Choose File
                    </Button>
                    <Button onClick={() => handleSubmitAnswer(currentQuestion.id)}>
                      <ScanText className="size-4 mr-2" />
                      Submit & Evaluate
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Evaluation Result */}
            {isAnswered && currentAnswer && (
              <div className="space-y-4 mt-2">
                <div
                  className={`rounded-lg border p-4 ${marksBg(currentAnswer.marks)}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="size-4" />
                      <span className="font-medium text-sm">Evaluation Result</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">
                        Similarity: {Math.round(currentAnswer.similarityScore * 100)}%
                      </span>
                      <Badge className={`border ${marksBg(currentAnswer.marks)}`}>
                        <Award className="size-3 mr-1" />
                        {currentAnswer.marks.toFixed(1)}/10 · {currentAnswer.grade}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mb-3">{currentAnswer.feedback}</p>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setExpandedResult(
                        expandedResult === currentQuestion.id ? null : currentQuestion.id
                      )
                    }
                    className="text-xs"
                  >
                    <Eye className="size-3 mr-1" />
                    {expandedResult === currentQuestion.id ? 'Hide' : 'Show'} detailed breakdown
                  </Button>
                </div>

                {/* Expanded Detail */}
                {expandedResult === currentQuestion.id && (
                  <Card className="border-border">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <BarChart3 className="size-4" />
                        Detailed Similarity Analysis
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Metric Bars */}
                      <div className="space-y-2.5">
                        <MetricBar label="Semantic Similarity (TF-IDF Cosine)" value={currentAnswer.cosineSimilarity} />
                        <MetricBar label="Keyword Coverage" value={currentAnswer.keywordCoverage} />
                        <MetricBar label="N-gram Overlap (Bigram Jaccard)" value={currentAnswer.bigramOverlap} />
                        <MetricBar label="Length Adequacy" value={currentAnswer.lengthAdequacy} />
                      </div>

                      {/* Extracted Text */}
                      {currentAnswer.extractedText && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                            <ScanText className="size-3" /> OCR Extracted Text:
                          </p>
                          <div className="bg-muted/50 rounded p-3 text-sm max-h-32 overflow-y-auto border border-border">
                            {currentAnswer.extractedText}
                          </div>
                        </div>
                      )}

                      {/* Strengths */}
                      {currentAnswer.strengths.length > 0 && (
                        <div>
                          <p className="text-xs text-green-400 mb-1">✓ Strengths:</p>
                          <ul className="space-y-1">
                            {currentAnswer.strengths.map((s, i) => (
                              <li key={i} className="text-xs text-muted-foreground flex gap-2">
                                <span className="text-green-400">•</span>{s}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Weaknesses */}
                      {currentAnswer.weaknesses.length > 0 && (
                        <div>
                          <p className="text-xs text-orange-400 mb-1">✗ Areas for improvement:</p>
                          <ul className="space-y-1">
                            {currentAnswer.weaknesses.map((w, i) => (
                              <li key={i} className="text-xs text-muted-foreground flex gap-2">
                                <span className="text-orange-400">•</span>{w}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Uploaded image preview */}
                      {currentAnswer.isImage && currentAnswer.fileData && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Your submitted document:</p>
                          <img
                            src={currentAnswer.fileData}
                            alt="Submitted document"
                            className="max-h-48 rounded border border-border object-contain"
                          />
                        </div>
                      )}

                      {/* Non-supported file notice */}
                      {!currentAnswer.isImage && !currentAnswer.extractedText?.startsWith('[') && !currentAnswer.extractedText && (
                        <div className="flex items-start gap-2 text-xs text-yellow-400 bg-yellow-500/10 rounded p-2">
                          <AlertTriangle className="size-3 shrink-0 mt-0.5" />
                          <span>No text could be extracted from this file type. Upload as JPG/PNG for full evaluation.</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Re-upload hint */}
                <p className="text-xs text-muted-foreground">
                  You can upload a new file to replace your previous submission and get a new evaluation.
                </p>
              </div>
            )}

            {/* Navigation */}
            <div className="flex justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => setCurrentQuestionIndex(Math.max(0, currentQuestionIndex - 1))}
                disabled={currentQuestionIndex === 0}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setCurrentQuestionIndex(
                    Math.min(room.questions.length - 1, currentQuestionIndex + 1)
                  )
                }
                disabled={currentQuestionIndex === room.questions.length - 1}
              >
                Next
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Completion Banner */}
        {allAnswered && mySubmission && (
          <Card className="mt-6 bg-green-500/5 border-green-500/20">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="flex-1 text-center sm:text-left">
                  <div className="flex items-center gap-2 justify-center sm:justify-start mb-1">
                    <Check className="size-5 text-green-400" />
                    <h3 className="text-green-400">All Questions Evaluated!</h3>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Total Score:{' '}
                    <span className={`font-mono font-bold ${marksColor(
                      mySubmission.answers.reduce((s, a) => s + a.marks, 0) / mySubmission.answers.length
                    )}`}>
                      {mySubmission.answers.reduce((s, a) => s + a.marks, 0).toFixed(1)} / {room.questions.length * 10}
                    </span>
                    &nbsp;({Math.round(
                      (mySubmission.answers.reduce((s, a) => s + a.marks, 0) / (room.questions.length * 10)) * 100
                    )}%)
                  </p>
                </div>
                <Button onClick={handleDownloadPDF} disabled={downloadingPdf} className="shrink-0">
                  {downloadingPdf ? (
                    <Loader2 className="size-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="size-4 mr-2" />
                  )}
                  Download PDF Report
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
