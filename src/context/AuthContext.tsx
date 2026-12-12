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

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken(forceRefresh);
    } catch {
      return null;
    }
  }, []);

  const authFetchWithRetry = useCallback(
    async (input: string, init: RequestInit = {}, retries = 2): Promise<Response | null> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
      }

      let token = await getIdToken(false);
      if (!token) return null;

      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const headers = new Headers(init.headers);
          headers.set('Authorization', `Bearer ${token}`);
          const res = await fetch(input, {
            ...init,
            cache: 'no-store',
            headers,
          });

          if (res.status === 401 && attempt < retries) {
            const refreshed = await getIdToken(true);
            if (!refreshed) return res;
            token = refreshed;
            continue;
          }

          if (res.status >= 500 && attempt < retries) {
            await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
            continue;
          }

          return res;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return null;
          }
          if (attempt < retries) {
            await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
            continue;
          }
          return null;
        }
      }
      return null;
    },
    [getIdToken]
  );

  const refreshWorkspace = useCallback(async () => {
    if (!auth.currentUser) {
      setBookmarks([]);
      setNotes([]);
      setProgress([]);
      return;
    }
    try {
      const [meRes, wsRes] = await Promise.all([
        authFetchWithRetry('/api/user/me'),
        authFetchWithRetry('/api/user/workspace'),
      ]);
      if (meRes?.ok) {
        const meData = await meRes.json();
        setDbUser(meData.user);
      }
      if (wsRes?.ok) {
        const wsData = await wsRes.json();
        setBookmarks(wsData.bookmarks || []);
        setNotes(wsData.notes || []);
        setProgress(wsData.progress || []);
      }
    } catch {
      // Transient workspace sync errors are ignored gracefully to avoid interrupting active reading
    }
  }, [authFetchWithRetry]);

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
      await authFetchWithRetry(`/api/user/bookmarks/${encodeURIComponent(verseKey)}`, {
        method: 'DELETE',
      });
    } else {
      await authFetchWithRetry('/api/user/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verseKey, label }),
      });
    }
    await refreshWorkspace();
  };

  const addNote = async (verseKey: string, noteType: string, content: string) => {
    const res = await authFetchWithRetry('/api/user/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verseKey, noteType, content }),
    });
    if (res?.ok) {
      await refreshWorkspace();
    }
  };

  const deleteNote = async (id: number) => {
    const res = await authFetchWithRetry(`/api/user/notes/${id}`, {
      method: 'DELETE',
    });
    if (res?.ok) {
      await refreshWorkspace();
    }
  };

  const recordProgress = async (moduleType: string, itemKey: string, score?: number) => {
    try {
      const res = await authFetchWithRetry('/api/user/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moduleType, itemKey, score }),
      });
      if (res?.ok) {
        const data = await res.json().catch(() => null);
        if (data?.progress) {
          setProgress((prev) => [data.progress, ...prev.filter((p) => p.id !== data.progress.id)]);
        } else {
          await refreshWorkspace();
        }
      }
    } catch {
      // Background progress tracking should never interrupt verse reading or quizzes
    }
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
