import { createClient } from '@supabase/supabase-js';

// These values should be stored in environment variables
// For now, using placeholder values - users need to add their own Supabase credentials
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://your-project.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Database types
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          role: 'staff' | 'student';
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          role: 'staff' | 'student';
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          role?: 'staff' | 'student';
          name?: string;
          created_at?: string;
        };
      };
      rooms: {
        Row: {
          id: string;
          room_key: string;
          staff_id: string;
          staff_name: string;
          title: string;
          questions: any;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_key: string;
          staff_id: string;
          staff_name: string;
          title: string;
          questions: any;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_key?: string;
          staff_id?: string;
          staff_name?: string;
          title?: string;
          questions?: any;
          created_at?: string;
        };
      };
      submissions: {
        Row: {
          id: string;
          room_key: string;
          student_id: string;
          student_name: string;
          answers: any;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_key: string;
          student_id: string;
          student_name: string;
          answers: any;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_key?: string;
          student_id?: string;
          student_name?: string;
          answers?: any;
          created_at?: string;
        };
      };
    };
  };
}
