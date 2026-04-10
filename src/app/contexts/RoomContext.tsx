import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface Question {
  id: string;
  text: string;
  answer: string;
}

export interface Room {
  id: string;
  roomKey: string;
  staffId: string;
  staffName: string;
  title: string;
  questions: Question[];
  createdAt: string;
}

export interface AnswerData {
  questionId: string;
  fileName: string;
  fileData: string;          // base64 data-URL
  isImage: boolean;          // was the file an image?
  extractedText: string;     // OCR / plain-text result
  similarityScore: number;   // 0–1 composite
  cosineSimilarity: number;
  keywordCoverage: number;
  bigramOverlap: number;
  lengthAdequacy: number;
  marks: number;             // 0–10
  grade: string;
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  submittedAt: string;
}

export interface StudentSubmission {
  id: string;
  roomKey: string;
  studentId: string;
  studentName: string;
  answers: AnswerData[];
}

interface RoomContextType {
  rooms: Room[];
  submissions: StudentSubmission[];
  createRoom: (title: string, questions: Question[], staffId: string, staffName: string) => string;
  getRoom: (roomKey: string) => Room | undefined;
  getRoomsByStaff: (staffId: string) => Room[];
  submitAnswer: (
    roomKey: string,
    questionId: string,
    fileName: string,
    fileData: string,
    studentId: string,
    studentName: string,
    isImage: boolean,
    extractedText: string,
    similarityScore: number,
    cosineSimilarity: number,
    keywordCoverage: number,
    bigramOverlap: number,
    lengthAdequacy: number,
    marks: number,
    grade: string,
    feedback: string,
    strengths: string[],
    weaknesses: string[]
  ) => void;
  getSubmissionsByRoom: (roomKey: string) => StudentSubmission[];
}

const RoomContext = createContext<RoomContextType | undefined>(undefined);

export function RoomProvider({ children }: { children: ReactNode }) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!loading) {
      localStorage.setItem('rooms', JSON.stringify(rooms));
      syncRoomsToSupabase();
    }
  }, [rooms, loading]);

  useEffect(() => {
    if (!loading) {
      localStorage.setItem('submissions', JSON.stringify(submissions));
      syncSubmissionsToSupabase();
    }
  }, [submissions, loading]);

  const loadData = async () => {
    try {
      // Try to load from Supabase first
      const { data: roomsData, error: roomsError } = await supabase
        .from('rooms')
        .select('*')
        .order('created_at', { ascending: false });

      const { data: submissionsData, error: submissionsError } = await supabase
        .from('submissions')
        .select('*')
        .order('created_at', { ascending: false });

      if (!roomsError && roomsData) {
        const formattedRooms = roomsData.map((r) => ({
          id: r.id,
          roomKey: r.room_key,
          staffId: r.staff_id,
          staffName: r.staff_name,
          title: r.title,
          questions: r.questions,
          createdAt: r.created_at,
        }));
        setRooms(formattedRooms);
        localStorage.setItem('rooms', JSON.stringify(formattedRooms));
      } else {
        // Fallback to localStorage
        const storedRooms = localStorage.getItem('rooms');
        if (storedRooms) setRooms(JSON.parse(storedRooms));
      }

      if (!submissionsError && submissionsData) {
        const formattedSubmissions = submissionsData.map((s) => ({
          id: s.id,
          roomKey: s.room_key,
          studentId: s.student_id,
          studentName: s.student_name,
          answers: s.answers,
        }));
        setSubmissions(formattedSubmissions);
        localStorage.setItem('submissions', JSON.stringify(formattedSubmissions));
      } else {
        // Fallback to localStorage
        const storedSubmissions = localStorage.getItem('submissions');
        if (storedSubmissions) setSubmissions(JSON.parse(storedSubmissions));
      }
    } catch (error) {
      console.error('Error loading data from Supabase:', error);
      // Fallback to localStorage
      const storedRooms = localStorage.getItem('rooms');
      const storedSubmissions = localStorage.getItem('submissions');
      if (storedRooms) setRooms(JSON.parse(storedRooms));
      if (storedSubmissions) setSubmissions(JSON.parse(storedSubmissions));
    } finally {
      setLoading(false);
    }
  };

  const syncRoomsToSupabase = async () => {
    try {
      // Sync each room to Supabase
      for (const room of rooms) {
        const { error } = await supabase
          .from('rooms')
          .upsert({
            id: room.id,
            room_key: room.roomKey,
            staff_id: room.staffId,
            staff_name: room.staffName,
            title: room.title,
            questions: room.questions,
            created_at: room.createdAt,
          }, { onConflict: 'id' });

        if (error) {
          console.error('Error syncing room to Supabase:', error);
        }
      }
    } catch (error) {
      console.error('Error syncing rooms to Supabase:', error);
    }
  };

  const syncSubmissionsToSupabase = async () => {
    try {
      // Sync each submission to Supabase
      for (const submission of submissions) {
        const { error } = await supabase
          .from('submissions')
          .upsert({
            id: submission.id,
            room_key: submission.roomKey,
            student_id: submission.studentId,
            student_name: submission.studentName,
            answers: submission.answers,
            created_at: new Date().toISOString(),
          }, { onConflict: 'id' });

        if (error) {
          console.error('Error syncing submission to Supabase:', error);
        }
      }
    } catch (error) {
      console.error('Error syncing submissions to Supabase:', error);
    }
  };

  const generateRoomKey = (): string =>
    Math.floor(100000 + Math.random() * 900000).toString();

  const createRoom = (
    title: string,
    questions: Question[],
    staffId: string,
    staffName: string
  ): string => {
    const roomKey = generateRoomKey();
    const newRoom: Room = {
      id: Math.random().toString(36).substring(7),
      roomKey,
      staffId,
      staffName,
      title,
      questions,
      createdAt: new Date().toISOString(),
    };
    setRooms((prev) => [...prev, newRoom]);
    return roomKey;
  };

  const getRoom = (roomKey: string): Room | undefined =>
    rooms.find((r) => r.roomKey === roomKey);

  const getRoomsByStaff = (staffId: string): Room[] =>
    rooms.filter((r) => r.staffId === staffId);

  const submitAnswer = (
    roomKey: string,
    questionId: string,
    fileName: string,
    fileData: string,
    studentId: string,
    studentName: string,
    isImage: boolean,
    extractedText: string,
    similarityScore: number,
    cosineSimilarity: number,
    keywordCoverage: number,
    bigramOverlap: number,
    lengthAdequacy: number,
    marks: number,
    grade: string,
    feedback: string,
    strengths: string[],
    weaknesses: string[]
  ) => {
    const answerData: AnswerData = {
      questionId,
      fileName,
      fileData,
      isImage,
      extractedText,
      similarityScore,
      cosineSimilarity,
      keywordCoverage,
      bigramOverlap,
      lengthAdequacy,
      marks,
      grade,
      feedback,
      strengths,
      weaknesses,
      submittedAt: new Date().toISOString(),
    };

    setSubmissions((prev) => {
      const existingIdx = prev.findIndex(
        (s) => s.roomKey === roomKey && s.studentId === studentId
      );

      if (existingIdx >= 0) {
        const updated = [...prev];
        const existingAnsIdx = updated[existingIdx].answers.findIndex(
          (a) => a.questionId === questionId
        );
        if (existingAnsIdx >= 0) {
          updated[existingIdx].answers[existingAnsIdx] = answerData;
        } else {
          updated[existingIdx].answers.push(answerData);
        }
        return updated;
      } else {
        const newSub: StudentSubmission = {
          id: Math.random().toString(36).substring(7),
          roomKey,
          studentId,
          studentName,
          answers: [answerData],
        };
        return [...prev, newSub];
      }
    });
  };

  const getSubmissionsByRoom = (roomKey: string): StudentSubmission[] =>
    submissions.filter((s) => s.roomKey === roomKey);

  return (
    <RoomContext.Provider
      value={{
        rooms,
        submissions,
        createRoom,
        getRoom,
        getRoomsByStaff,
        submitAnswer,
        getSubmissionsByRoom,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}

export function useRooms() {
  const context = useContext(RoomContext);
  if (!context) throw new Error('useRooms must be used within a RoomProvider');
  return context;
}
