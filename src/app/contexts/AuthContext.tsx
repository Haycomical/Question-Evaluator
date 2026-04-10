import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export type UserRole = 'staff' | 'student';

interface User {
  id: string;
  email: string;
  role: UserRole;
  name: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, role: UserRole) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      // Try to get session from Supabase
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        // Load user data from Supabase
        const { data: userData, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (userData && !error) {
          setUser({
            id: userData.id,
            email: userData.email,
            role: userData.role,
            name: userData.name,
          });
        }
      } else {
        // Fallback to localStorage for demo mode
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      }
    } catch (error) {
      console.error('Error checking user:', error);
      // Fallback to localStorage
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string, role: UserRole) => {
    try {
      // Try Supabase authentication first
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        // If auth fails, try to sign up (for demo purposes)
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });

        if (signUpError) {
          throw signUpError;
        }

        if (signUpData.user) {
          // Create user record
          const newUser = {
            id: signUpData.user.id,
            email,
            role,
            name: email.split('@')[0],
          };

          const { error: insertError } = await supabase
            .from('users')
            .insert([newUser]);

          if (insertError) {
            console.error('Error creating user record:', insertError);
            // Fallback to localStorage
            throw insertError;
          }

          setUser(newUser);
          localStorage.setItem('user', JSON.stringify(newUser));
        }
      } else if (authData.user) {
        // Load user data
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('*')
          .eq('id', authData.user.id)
          .single();

        if (userData && !userError) {
          setUser({
            id: userData.id,
            email: userData.email,
            role: userData.role,
            name: userData.name,
          });
          localStorage.setItem('user', JSON.stringify(userData));
        }
      }
    } catch (error) {
      console.error('Supabase auth error:', error);

      // Fallback to localStorage-based authentication with consistent ID
      // Generate a consistent ID based on email and role to fix the login issue
      const consistentId = btoa(`${email}-${role}`).replace(/[^a-zA-Z0-9]/g, '').substring(0, 20);

      const mockUser: User = {
        id: consistentId,
        email,
        role,
        name: email.split('@')[0],
      };

      setUser(mockUser);
      localStorage.setItem('user', JSON.stringify(mockUser));
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }

    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAuthenticated: !!user,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
