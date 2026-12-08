import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { DbUser, StudyMode } from '../types/quran';

interface BookmarkItem {
  id: number;
  verseKey: string;
  label: string | null;
  createdAt: string;
}

interface NoteItem {
  id: number;
  verseKey: string;
  noteType: string;
  content: string;
  createdAt: string;
}

interface ProgressItem {
  id: number;
  moduleType: string;
  itemKey: string;
  score: number | null;
  createdAt: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: DbUser | null;
  authLoading: boolean;
  studyMode: StudyMode;
  setStudyMode: (mode: StudyMode) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  readingMode: boolean;
  toggleReadingMode: () => void;
  bookmarks: BookmarkItem[];
  notes: NoteItem[];
  progress: ProgressItem[];
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshWorkspace: () => Promise<void>;
  toggleBookmark: (verseKey: string, label?: string) => Promise<void>;
  addNote: (verseKey: string, noteType: string, content: string) => Promise<void>;
  deleteNote: (id: number) => Promise<void>;
  recordProgress: (moduleType: string, itemKey: string, score?: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [studyMode, setStudyModeState] = useState<StudyMode>('scholar');
  const [darkMode, setDarkMode] = useState(false);
  const [readingMode, setReadingMode] = useState(false);

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [progress, setProgress] = useState<ProgressItem[]>([]);

  useEffect(() => {
    const savedTheme = localStorage.getItem('qi_dark_mode');
    if (savedTheme === 'true') {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }
    const savedMode = localStorage.getItem('qi_study_mode');
    if (savedMode === 'learn' || savedMode === 'scholar') {
      setStudyModeState(savedMode);
    }
  }, []);

  const setStudyMode = (mode: StudyMode) => {
    setStudyModeState(mode);
    localStorage.setItem('qi_study_mode', mode);
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('qi_dark_mode', String(next));
      return next;
    });
  };

  const toggleReadingMode = () => {
    setReadingMode((prev) => !prev);
  };

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  }, []);

  const refreshWorkspace = useCallback(async () => {
    if (!auth.currentUser) {
      setBookmarks([]);
      setNotes([]);
      setProgress([]);
      return;
    }
    try {
      const token = await auth.currentUser.getIdToken();
      const [meRes, wsRes] = await Promise.all([
        fetch('/api/user/me', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/user/workspace', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setDbUser(meData.user);
      }
      if (wsRes.ok) {
        const wsData = await wsRes.json();
        setBookmarks(wsData.bookmarks || []);
        setNotes(wsData.notes || []);
        setProgress(wsData.progress || []);
      }
    } catch (err) {
      console.error('Failed to sync workspace:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await refreshWorkspace();
      } else {
        setDbUser(null);
        setBookmarks([]);
        setNotes([]);
        setProgress([]);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [refreshWorkspace]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleAuthProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const toggleBookmark = async (verseKey: string, label?: string) => {
    const token = await getIdToken();
    if (!token) {
      await signInWithGoogle();
      return;
    }
    const exists = bookmarks.some((b) => b.verseKey === verseKey);
    if (exists) {
      await fetch(`/api/user/bookmarks/${encodeURIComponent(verseKey)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } else {
      await fetch('/api/user/bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ verseKey, label }),
      });
    }
    await refreshWorkspace();
  };

  const addNote = async (verseKey: string, noteType: string, content: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch('/api/user/notes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ verseKey, noteType, content }),
    });
    if (res.ok) {
      await refreshWorkspace();
    }
  };

  const deleteNote = async (id: number) => {
    const token = await getIdToken();
    if (!token) return;
    await fetch(`/api/user/notes/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await refreshWorkspace();
  };

  const recordProgress = async (moduleType: string, itemKey: string, score?: number) => {
    const token = await getIdToken();
    if (!token) return;
    await fetch('/api/user/progress', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ moduleType, itemKey, score }),
    });
    await refreshWorkspace();
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        authLoading,
        studyMode,
        setStudyMode,
        darkMode,
        toggleDarkMode,
        readingMode,
        toggleReadingMode,
        bookmarks,
        notes,
        progress,
        signInWithGoogle,
        logout,
        getIdToken,
        refreshWorkspace,
        toggleBookmark,
        addNote,
        deleteNote,
        recordProgress,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
