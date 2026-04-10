import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { useRooms, Question } from '../contexts/RoomContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { ArrowLeft, Plus, Trash2, Check } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';

export function CreateRoom() {
  const { user } = useAuth();
  const { createRoom } = useRooms();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState<Question[]>([
    { id: '1', text: '', answer: '' },
  ]);
  const [createdRoomKey, setCreatedRoomKey] = useState<string | null>(null);

  const addQuestion = () => {
    setQuestions([
      ...questions,
      { id: Date.now().toString(), text: '', answer: '' },
    ]);
  };

  const removeQuestion = (id: string) => {
    if (questions.length > 1) {
      setQuestions(questions.filter((q) => q.id !== id));
    }
  };

  const updateQuestion = (id: string, field: 'text' | 'answer', value: string) => {
    setQuestions(
      questions.map((q) => (q.id === id ? { ...q, [field]: value } : q))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error('Please enter a room title');
      return;
    }

    const invalidQuestions = questions.filter((q) => !q.text.trim() || !q.answer.trim());
    if (invalidQuestions.length > 0) {
      toast.error('Please fill in all questions and answers');
      return;
    }

    if (!user) {
      toast.error('You must be logged in');
      return;
    }

    const roomKey = createRoom(title, questions, user.id, user.name);
    setCreatedRoomKey(roomKey);
    toast.success('Room created successfully!');
  };

  const handleCopyAndClose = () => {
    if (createdRoomKey) {
      navigator.clipboard.writeText(createdRoomKey);
      toast.success('Room key copied to clipboard!');
    }
    navigate('/staff');
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate('/staff')}>
            <ArrowLeft className="size-4 mr-2" />
            Back
          </Button>
          <div>
            <h1>Create New Room</h1>
            <p className="text-sm text-muted-foreground">Set up questions for student evaluation</p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Room Title */}
          <Card>
            <CardHeader>
              <CardTitle>Room Details</CardTitle>
              <CardDescription>Give your room a descriptive title</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="title">Room Title</Label>
                <Input
                  id="title"
                  placeholder="e.g., Mathematics Final Exam 2026"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bg-input-background"
                />
              </div>
            </CardContent>
          </Card>

          {/* Questions */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Questions & Answers</CardTitle>
                  <CardDescription>Add questions and their expected answers</CardDescription>
                </div>
                <Button type="button" variant="outline" onClick={addQuestion}>
                  <Plus className="size-4 mr-2" />
                  Add Question
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {questions.map((question, index) => (
                <div key={question.id} className="border border-border rounded-lg p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3>Question {index + 1}</h3>
                    {questions.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeQuestion(question.id)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`question-${question.id}`}>Question</Label>
                    <Textarea
                      id={`question-${question.id}`}
                      placeholder="Enter your question here..."
                      value={question.text}
                      onChange={(e) => updateQuestion(question.id, 'text', e.target.value)}
                      rows={3}
                      className="bg-input-background"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`answer-${question.id}`}>Expected Answer</Label>
                    <Textarea
                      id={`answer-${question.id}`}
                      placeholder="Enter the expected answer..."
                      value={question.answer}
                      onChange={(e) => updateQuestion(question.id, 'answer', e.target.value)}
                      rows={3}
                      className="bg-input-background"
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Submit Button */}
          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={() => navigate('/staff')}>
              Cancel
            </Button>
            <Button type="submit">Create Room</Button>
          </div>
        </form>
      </main>

      {/* Success Dialog */}
      <Dialog open={!!createdRoomKey} onOpenChange={() => setCreatedRoomKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Check className="size-5 text-green-500" />
              Room Created Successfully!
            </DialogTitle>
            <DialogDescription>
              Share this room key with your students
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-primary/10 border border-primary/20 rounded-lg p-6 text-center">
              <p className="text-sm text-muted-foreground mb-2">Room Key</p>
              <p className="text-3xl tracking-wider">{createdRoomKey}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => navigate('/staff')}>
                Close
              </Button>
              <Button className="flex-1" onClick={handleCopyAndClose}>
                Copy Key & Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
