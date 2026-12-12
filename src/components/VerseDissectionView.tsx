import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Download,
  GraduationCap,
  BookOpen,
  Pause,
  Play,
  Printer,
  Square,
  Volume2,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  SurahSummary,
  TafsirEntryRecord,
  VerseRecord,
  VerseWordRecord,
  WorkspaceTab,
} from '../types/quran';
import { AyahRosette } from './IslamicOrnament';
import {
  findMatchingWordPosition,
  renderHighlightedArabicVerse,
  renderHighlightedTranslationText,
} from '../utils/quranHighlight';
import {
  QARI_OPTIONS,
  SyncedArabicVerseText,
  SyncedTranslationText,
  VerseAudioTiming,
  buildVerseAudioUrl,
  resolveAudioSegmentState,
} from '../utils/syncedTranslation';

interface VerseDissectionProps {
  verseKey: string;
  surahs: SurahSummary[];
  searchHighlightQuery?: string;
  onBackToSearch?: () => void;
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

interface DissectionResponse {
  verse: VerseRecord;
  surah: SurahSummary;
  navigation: { prevKey: string | null; nextKey: string | null };
  words: VerseWordRecord[];
  tafsirs: TafsirEntryRecord[];
  asbab: {
    hasVerifiedNarration: boolean;
    narrationText: string;
    historicalEvent: string;
    figuresInvolved: string;
    chronology: string;
    narratorCompanion: string;
    sourceBook: string;
    sanadStatus: string;
    hadithScholarGrade: string;
    scholarlyDifferences: string;
    verificationStatus: string;
  };
  relatedLinks: Array<{
    id: number;
    sourceVerseKey: string;
    targetVerseKey: string;
    relationshipType: string;
    title: string;
    explanation: string;
    sourceReference: string;
  }>;
  curatedAnalysis: {
    arabicAnalysis: {
      nahwu: string;
      sharaf: string;
      balaghah: string;
      irabSummary: string;
      maani: string;
      bayan: string;
      badi: string;
      vocabularyChoice: string;
    };
    fiqhAndSharia: {
      isAhkamVerse: boolean;
      domain: string;
      summary: string;
      madhhabOpinions: Array<{
        madhhab: string;
        opinion: string;
        dalil: string;
        reference: string;
      }>;
    };
    lessonsAndImplementation: {
      coreMessage: string;
      faithLesson: string;
      moralLesson: string;
      lifeLesson: string;
      familyImpl: string;
      workImpl: string;
      societyImpl: string;
      personalReflection: string;
      actionableDeed: string;
      methodologyNote: string;
    };
  } | null;
}

const WAQAF_MARKS: Array<{ symbol: string; name: string; meaning: string }> = [
  { symbol: 'مـ', name: 'Waqaf Lazim', meaning: 'Wajib berhenti agar makna tidak berubah.' },
  { symbol: 'قلى', name: 'Al-Waqfu Aula', meaning: 'Berhenti lebih utama daripada menyambung.' },
  { symbol: 'صلى', name: 'Al-Washlu Aula', meaning: 'Menyambung bacaan lebih utama daripada berhenti.' },
  { symbol: 'ج', name: 'Waqaf Ja\'iz', meaning: 'Boleh berhenti dan boleh menyambung.' },
  { symbol: 'لا', name: 'La Waqfa Fih', meaning: 'Tidak dianjurkan berhenti di tanda ini.' },
  { symbol: 'ۛ', name: 'Waqaf Mu\'anaqah', meaning: 'Berhenti pada salah satu dari dua tanda titik tiga.' },
];

export const VerseDissectionView: React.FC<VerseDissectionProps> = ({
  verseKey,
  surahs,
  searchHighlightQuery = '',
  onBackToSearch,
  onNavigate,
}) => {
  const {
    studyMode,
    setStudyMode,
    bookmarks,
    toggleBookmark,
    notes,
    addNote,
    deleteNote,
    firebaseUser,
    signInWithGoogle,
    recordProgress,
  } = useAuth();

  const [data, setData] = useState<DissectionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [scriptType, setScriptType] = useState<'uthmani' | 'simple'>('uthmani');
  const [selectedQari, setSelectedQari] = useState<string>(QARI_OPTIONS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [timingsMap, setTimingsMap] = useState<Record<string, VerseAudioTiming>>({});

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const autoAdvanceRef = useRef(autoAdvance);
  const selectedQariRef = useRef(selectedQari);
  const activeSurahIdRef = useRef<number>(Number(verseKey.split(':')[0]) || 1);
  const pendingAutoPlayRef = useRef(false);
  const nextVerseKeyRef = useRef<string | null>(null);
  const verseSectionRef = useRef<HTMLElement | null>(null);
  const searchHighlightQueryRef = useRef(searchHighlightQuery);
  const rafRef = useRef<number | null>(null);
  const playbackTokenRef = useRef(0);
  const timingsCacheRef = useRef<Record<string, Record<string, VerseAudioTiming>>>({});
  const timingsPromiseRef = useRef<Record<string, Promise<Record<string, VerseAudioTiming>>>>({});

  useEffect(() => {
    searchHighlightQueryRef.current = searchHighlightQuery;
  }, [searchHighlightQuery]);

  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
  }, [autoAdvance]);

  useEffect(() => {
    selectedQariRef.current = selectedQari;
  }, [selectedQari]);

  const ensureTimingsFor = useCallback(
    (targetSurahId: number, qariId: string): Promise<Record<string, VerseAudioTiming>> => {
      const cacheKey = `${targetSurahId}:${qariId}`;
      const cached = timingsCacheRef.current[cacheKey];
      if (cached) {
        if (targetSurahId === activeSurahIdRef.current && qariId === selectedQariRef.current) {
          setTimingsMap(cached);
        }
        return Promise.resolve(cached);
      }

      const inflight = timingsPromiseRef.current[cacheKey];
      if (inflight) {
        return inflight;
      }

      const promise = fetch(
        `/api/audio-timings/${targetSurahId}?qari=${encodeURIComponent(qariId)}`,
        { cache: 'default' }
      )
        .then(async (res) => {
          if (!res.ok) return {};
          const body = (await res.json().catch(() => null)) as {
            timings?: Record<string, VerseAudioTiming>;
          } | null;
          return body?.timings || {};
        })
        .catch(() => ({} as Record<string, VerseAudioTiming>))
        .then((result) => {
          delete timingsPromiseRef.current[cacheKey];
          if (Object.keys(result).length > 0) {
            timingsCacheRef.current[cacheKey] = result;
          }
          if (targetSurahId === activeSurahIdRef.current && qariId === selectedQariRef.current) {
            setTimingsMap(result);
          }
          return result;
        });

      timingsPromiseRef.current[cacheKey] = promise;
      return promise;
    },
    []
  );

  useEffect(() => {
    const surahIdNum = Number(verseKey.split(':')[0]) || 1;
    activeSurahIdRef.current = surahIdNum;
    setTimingsMap(timingsCacheRef.current[`${surahIdNum}:${selectedQari}`] || {});
    void ensureTimingsFor(surahIdNum, selectedQari);
  }, [verseKey, selectedQari, ensureTimingsFor]);

  const stopProgressLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const syncAudioMetrics = useCallback((expectedToken?: number) => {
    if (expectedToken !== undefined && playbackTokenRef.current !== expectedToken) return;
    const audio = audioElRef.current;
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const cur = Number.isFinite(audio.currentTime) && audio.currentTime >= 0 ? audio.currentTime : 0;
    setAudioDuration(dur);
    setAudioCurrentTime(cur);
    if (dur > 0) {
      setAudioProgress(Math.min(1, Math.max(0, cur / dur)));
    }
  }, []);

  const startProgressLoop = useCallback(
    (expectedToken?: number) => {
      stopProgressLoop();
      const tick = () => {
        if (expectedToken !== undefined && playbackTokenRef.current !== expectedToken) {
          rafRef.current = null;
          return;
        }
        const audio = audioElRef.current;
        if (!audio || audio.paused || audio.ended) {
          rafRef.current = null;
          return;
        }
        syncAudioMetrics(expectedToken);
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    },
    [stopProgressLoop, syncAudioMetrics]
  );

  useEffect(() => {
    return () => {
      playbackTokenRef.current += 1;
      stopProgressLoop();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.ontimeupdate = null;
        audioElRef.current.onloadedmetadata = null;
      }
    };
  }, [stopProgressLoop]);

  const [activeSubTab, setActiveSubTab] = useState<
    'kata' | 'bahasa' | 'tafsir' | 'asbab' | 'fiqh' | 'implementasi'
  >('tafsir');
  const [selectedTafsirSlug, setSelectedTafsirSlug] = useState<string>('all');
  const [selectedWordPos, setSelectedWordPos] = useState<number | null>(null);

  const [jumpSurah, setJumpSurah] = useState<number>(Number(verseKey.split(':')[0]) || 1);
  const [jumpAyah, setJumpAyah] = useState<number>(Number(verseKey.split(':')[1]) || 1);

  const [noteInput, setNoteInput] = useState('');
  const [noteType, setNoteType] = useState('tadabbur');
  const [savingNote, setSavingNote] = useState(false);

  const playVerseAudio = useCallback(
    async (surahNum: number, verseNum: number, qariId: string) => {
      const token = ++playbackTokenRef.current;
      stopProgressLoop();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.ontimeupdate = null;
        audioElRef.current.onloadedmetadata = null;
      }

      setAudioProgress(0);
      setAudioCurrentTime(0);
      setAudioDuration(0);
      setIsPlaying(true);

      const loadedTimings = await ensureTimingsFor(surahNum, qariId);
      if (playbackTokenRef.current !== token) return;

      const timing = loadedTimings[`${surahNum}:${verseNum}`];
      const srcUrl = timing?.audioUrl || buildVerseAudioUrl(surahNum, verseNum, qariId);

      if (!audioElRef.current) {
        audioElRef.current = new Audio();
      }
      const audio = audioElRef.current;
      audio.pause();
      audio.src = srcUrl;
      audio.currentTime = 0;

      audio.onloadedmetadata = () => {
        if (playbackTokenRef.current !== token) return;
        syncAudioMetrics(token);
      };

      audio.ontimeupdate = () => {
        if (playbackTokenRef.current !== token) return;
        syncAudioMetrics(token);
      };

      audio.onended = () => {
        if (playbackTokenRef.current !== token) return;
        stopProgressLoop();
        setAudioProgress(1);
        const nextKey = nextVerseKeyRef.current;
        if (autoAdvanceRef.current && nextKey) {
          pendingAutoPlayRef.current = true;
          onNavigate('verse', { verseKey: nextKey });
          return;
        }
        setIsPlaying(false);
        setAudioProgress(0);
        setAudioCurrentTime(0);
      };

      audio.onerror = () => {
        if (playbackTokenRef.current !== token) return;
        stopProgressLoop();
        pendingAutoPlayRef.current = false;
        setIsPlaying(false);
        setAudioProgress(0);
      };

      audio
        .play()
        .then(() => {
          if (playbackTokenRef.current !== token) {
            audio.pause();
            return;
          }
          startProgressLoop(token);
        })
        .catch(() => {
          if (playbackTokenRef.current !== token) return;
          stopProgressLoop();
          pendingAutoPlayRef.current = false;
          setIsPlaying(false);
          setAudioProgress(0);
        });
    },
    [ensureTimingsFor, onNavigate, startProgressLoop, stopProgressLoop, syncAudioMetrics]
  );

  const playVerseAudioRef = useRef(playVerseAudio);
  useEffect(() => {
    playVerseAudioRef.current = playVerseAudio;
  }, [playVerseAudio]);

  useEffect(() => {
    const [sStr, aStr] = verseKey.split(':');
    setJumpSurah(Number(sStr) || 1);
    setJumpAyah(Number(aStr) || 1);
    setSelectedWordPos(null);
    playbackTokenRef.current += 1;
    stopProgressLoop();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current.ontimeupdate = null;
      audioElRef.current.onloadedmetadata = null;
    }
    setAudioProgress(0);
    setAudioCurrentTime(0);
    setAudioDuration(0);
    setIsPlaying(false);

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/verses/${encodeURIComponent(verseKey)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || 'Gagal memuat analisis ayat.');
        }
        return res.json();
      })
      .then((resData: DissectionResponse) => {
        if (!active) return;
        setData(resData);
        const matchedPos = findMatchingWordPosition(
          resData.words || [],
          searchHighlightQueryRef.current
        );
        if (matchedPos !== null) {
          setSelectedWordPos(matchedPos);
        }
        nextVerseKeyRef.current =
          resData.navigation.nextKey ||
          (resData.surah.number < 114 ? `${resData.surah.number + 1}:1` : null);
        if (firebaseUser) {
          recordProgress('verse', verseKey).catch(() => {});
        }
        if (pendingAutoPlayRef.current) {
          pendingAutoPlayRef.current = false;
          window.requestAnimationFrame(() => {
            verseSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
          playVerseAudioRef.current(
            resData.verse.surahId,
            resData.verse.verseNumber,
            selectedQariRef.current
          );
        }
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        pendingAutoPlayRef.current = false;
        setError(err instanceof Error ? err.message : 'Gagal memuat analisis ayat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [verseKey, reloadTick, stopProgressLoop]);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSurah = surahs.find((s) => s.number === jumpSurah);
    const maxAyah = targetSurah?.verseCount ?? 286;
    const clampedAyah = Math.max(1, Math.min(jumpAyah, maxAyah));
    onNavigate('verse', { verseKey: `${jumpSurah}:${clampedAyah}` });
  };

  const handlePlayVerseAudio = () => {
    if (!data) return;
    const audio = audioElRef.current;
    if (isPlaying && audio) {
      audio.pause();
      stopProgressLoop();
      syncAudioMetrics();
      pendingAutoPlayRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (
      !isPlaying &&
      audio &&
      audio.src &&
      audioProgress > 0 &&
      audioProgress < 0.99 &&
      audio.paused
    ) {
      const activeToken = playbackTokenRef.current;
      setIsPlaying(true);
      audio
        .play()
        .then(() => startProgressLoop(activeToken))
        .catch(() => setIsPlaying(false));
      return;
    }
    nextVerseKeyRef.current =
      data.navigation.nextKey ||
      (data.surah.number < 114 ? `${data.surah.number + 1}:1` : null);
    void playVerseAudio(data.verse.surahId, data.verse.verseNumber, selectedQari);
  };

  const handleStopVerseAudio = () => {
    playbackTokenRef.current += 1;
    stopProgressLoop();
    pendingAutoPlayRef.current = false;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setAudioProgress(0);
    setAudioCurrentTime(0);
    setAudioDuration(0);
  };

  const handlePlayWordAudio = (audioUrl: string | null) => {
    if (!audioUrl) return;
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {});
  };

  const handleExportResearch = () => {
    if (!data) return;
    const lines = [
      `# Dossier Riset Ayat: QS. ${data.surah.nameLatin} (${data.verse.verseKey})`,
      `Tanggal Ekspor: ${new Date().toISOString()}`,
      ``,
      `## Teks Al-Qur'an (Rasm Utsmani)`,
      data.verse.textUthmani,
      ``,
      `## Terjemahan Kemenag RI`,
      data.verse.translationId,
      ``,
      `## Metadata Mushaf`,
      `- Juz: ${data.verse.juzNumber} | Hizb: ${data.verse.hizbNumber} | Rubu': ${data.verse.rubuNumber} | Halaman Madinah: ${data.verse.pageMadinah}`,
      `- Golongan: ${data.verse.revelationType}`,
      ``,
      `## Asbabun Nuzul`,
      data.asbab.narrationText,
      `Sumber: ${data.asbab.sourceBook}`,
      ``,
      `## Komparasi Tafsir`,
      ...data.tafsirs.map(
        (t) => `### ${t.source.title}\n${t.coreExplanation}\nReferensi: ${t.volumePageRef}\n`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riset-ayat-${data.verse.verseKey.replace(':', '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSavingNote(true);
    try {
      await addNote(verseKey, noteType, noteInput);
      setNoteInput('');
    } finally {
      setSavingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" role="status" aria-live="polite">
        <div className="p-6 rounded-xl bg-[#063D30]/10 dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin shrink-0" />
          <p className="text-xs font-medium text-[#063D30] dark:text-[#F5DFB3]">
            Membedah QS. {verseKey} (teks Rasm Utsmani, morfologi kata, dan komparasi tafsir)...
          </p>
        </div>
        <div className="h-56 rounded-2xl bg-[#EAE4D7] dark:bg-[#042820] animate-pulse" />
        <div className="h-96 rounded-2xl bg-[#EAE4D7] dark:bg-[#042820] animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4">
        <p className="text-sm text-red-700 dark:text-red-300">{error || 'Ayat tidak ditemukan.'}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="px-4 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold cursor-pointer"
          >
            Coba Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => onNavigate('verse', { verseKey: '1:1' })}
            className="px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-medium cursor-pointer"
          >
            Buka QS. Al-Fatihah 1:1
          </button>
          {onBackToSearch && (
            <button
              type="button"
              onClick={onBackToSearch}
              className="px-4 py-2 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium cursor-pointer"
            >
              ← Kembali ke Pencarian
            </button>
          )}
        </div>
      </div>
    );
  }

  const { verse, surah, navigation, words, tafsirs, asbab, relatedLinks, curatedAnalysis } = data;
  const isBookmarked = bookmarks.some((b) => b.verseKey === verse.verseKey);
  const verseNotes = notes.filter((n) => n.verseKey === verse.verseKey);
  const selectedWord = words.find((w) => w.position === selectedWordPos) || words[0] || null;
  const detectedWaqaf = WAQAF_MARKS.filter((m) => verse.textUthmani.includes(m.symbol));
  const activeVerseTiming = timingsMap[verse.verseKey];
  const activeCurrentTimeMs = audioCurrentTime * 1000;
  const activeSegmentState = resolveAudioSegmentState(
    activeCurrentTimeMs,
    audioDuration * 1000,
    activeVerseTiming?.segments,
    audioProgress
  );

  const jewelCycle = [
    {
      surface: 'bg-[#063D30] dark:bg-[#042E24] border-[#72C2A8]/45 hover:border-[#C7A56B]',
      accent: 'text-[#F5DFB3]',
      sub: 'text-[#CFE0D9]',
      inner: 'bg-[#032A21]/80 border-[#72C2A8]/30',
    },
    {
      surface: 'bg-[#143658] dark:bg-[#102B47] border-[#78A6D8]/45 hover:border-[#C7A56B]',
      accent: 'text-[#B8D7F7]',
      sub: 'text-[#CCE0F5]',
      inner: 'bg-[#0C223A]/80 border-[#78A6D8]/30',
    },
    {
      surface: 'bg-[#5A3E1B] dark:bg-[#493215] border-[#E0BE7F]/45 hover:border-[#F5DFB3]',
      accent: 'text-[#F5DFB3]',
      sub: 'text-[#EFE1C6]',
      inner: 'bg-[#3A270F]/80 border-[#E0BE7F]/30',
    },
    {
      surface: 'bg-[#0F464B] dark:bg-[#0B373B] border-[#6CC2C7]/45 hover:border-[#C7A56B]',
      accent: 'text-[#B5ECEF]',
      sub: 'text-[#C8EBED]',
      inner: 'bg-[#092C30]/80 border-[#6CC2C7]/30',
    },
    {
      surface: 'bg-[#54212D] dark:bg-[#431923] border-[#D994A2]/45 hover:border-[#F5DFB3]',
      accent: 'text-[#F6C8D1]',
      sub: 'text-[#F2D9DF]',
      inner: 'bg-[#36131C]/80 border-[#D994A2]/30',
    },
    {
      surface: 'bg-[#252B54] dark:bg-[#1C2142] border-[#969CE0]/45 hover:border-[#C7A56B]',
      accent: 'text-[#CFD3FA]',
      sub: 'text-[#D6DAFA]',
      inner: 'bg-[#171B38]/80 border-[#969CE0]/30',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Toolbar: Mode Switcher (Learn vs Scholar) + Quick Verse Jumper */}
      <div className="bg-[#0F464B] dark:bg-[#0B373B] border border-[#6CC2C7]/45 text-[#F8F5EC] rounded-xl p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          {onBackToSearch && (
            <button
              type="button"
              onClick={onBackToSearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#063D30] border border-[#C7A56B]/50 text-xs font-semibold text-[#FFE45E] hover:bg-[#0A5241] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Pencarian</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('surah-detail', { surahId: surah.number })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5DFB3] hover:text-white hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Surah {surah.nameLatin}</span>
          </button>

          <form onSubmit={handleJump} className="flex items-center gap-2">
            <select
              value={jumpSurah}
              onChange={(e) => {
                setJumpSurah(Number(e.target.value));
                setJumpAyah(1);
              }}
              aria-label="Pilih Surah"
              className="px-2.5 py-1.5 rounded-lg bg-[#063D30] border border-[#C7A56B]/40 text-xs font-medium text-white"
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.nameLatin} ({s.verseCount})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={surahs.find((s) => s.number === jumpSurah)?.verseCount ?? 286}
              value={jumpAyah}
              onChange={(e) => setJumpAyah(Number(e.target.value))}
              aria-label="Nomor Ayat"
              className="w-16 px-2.5 py-1.5 rounded-lg bg-[#063D30] border border-[#C7A56B]/40 text-xs font-mono-data text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-semibold hover:bg-[#DFB76E] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Buka
            </button>
          </form>
        </div>

        {/* Learn Mode vs Scholar Mode Toggle (BAGIAN 14) */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#063D30] border border-[#C7A56B]/30 rounded-lg">
            <button
              type="button"
              onClick={() => setStudyMode('learn')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                studyMode === 'learn'
                  ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                  : 'text-[#DFD8CA] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Learn Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setStudyMode('scholar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                studyMode === 'scholar'
                  ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                  : 'text-[#DFD8CA] hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Scholar Mode</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {navigation.prevKey && (
              <button
                type="button"
                onClick={() => onNavigate('verse', { verseKey: navigation.prevKey! })}
                className="px-2.5 py-1.5 rounded-lg bg-[#063D30] border border-[#C7A56B]/40 text-xs font-mono-data text-[#F8F5EC] hover:border-[#F5DFB3] whitespace-nowrap shrink-0 cursor-pointer"
              >
                ← {navigation.prevKey}
              </button>
            )}
            {navigation.nextKey && (
              <button
                type="button"
                onClick={() => onNavigate('verse', { verseKey: navigation.nextKey! })}
                className="px-2.5 py-1.5 rounded-lg bg-[#063D30] border border-[#C7A56B]/40 text-xs font-mono-data text-[#F8F5EC] hover:border-[#F5DFB3] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {navigation.nextKey} →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* A. TEKS AL-QUR'AN & B. INFORMASI AYAT */}
      <section
        ref={verseSectionRef}
        className="bg-gradient-to-br from-[#063D30] via-[#0A4A3B] to-[#143658] text-[#F8F5EC] rounded-2xl p-6 lg:p-9 border border-[#C7A56B]/45 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C7A56B]/30 pb-4">
          <div className="flex items-center gap-3">
            <AyahRosette number={verse.verseNumber} className="text-[#E5C384]" />
            <div>
              <h1 className="font-display text-2xl lg:text-3xl font-semibold text-white">
                QS. {surah.nameLatin} ({verse.verseKey})
              </h1>
              <p className="text-xs text-[#E5DEC9]">
                Juz {verse.juzNumber} · Hizb {verse.hizbNumber} · Rubu&apos; {verse.rubuNumber} ·
                Ruku&apos; {verse.rukuNumber} · Manzil {verse.manzilNumber} · Hal. {verse.pageMadinah}{' '}
                (Mushaf Madinah) · {verse.revelationType}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            {(isPlaying || audioProgress > 0) && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePlayVerseAudio}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-semibold hover:bg-[#DFB76E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Jeda Tilawah' : 'Lanjutkan Tilawah'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopVerseAudio}
                  title="Hentikan tilawah"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C7A56B]/45 text-xs font-medium text-white hover:bg-[#022C22] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>Hentikan</span>
                </button>
              </div>
            )}

            <div className="flex items-center gap-1 p-1 bg-[#022C22] rounded-lg border border-[#C7A56B]/25">
              <button
                type="button"
                onClick={() => setScriptType('uthmani')}
                className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  scriptType === 'uthmani' ? 'bg-[#C7A56B] text-[#022C22] font-semibold' : 'text-[#DFD8CA]'
                }`}
              >
                Utsmani
              </button>
              <button
                type="button"
                onClick={() => setScriptType('simple')}
                className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  scriptType === 'simple' ? 'bg-[#C7A56B] text-[#022C22] font-semibold' : 'text-[#DFD8CA]'
                }`}
              >
                Standar
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleBookmark(verse.verseKey, `${surah.nameLatin} ${verse.verseKey}`)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                isBookmarked
                  ? 'bg-[#C7A56B] text-[#022C22] border-[#C7A56B] font-semibold'
                  : 'border-[#C7A56B]/45 text-white hover:bg-[#022C22]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{isBookmarked ? 'Tersimpan' : 'Bookmark'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportResearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C7A56B]/45 text-xs font-medium text-white hover:bg-[#022C22] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Riset</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C7A56B]/45 text-xs font-medium text-white hover:bg-[#022C22] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>

        {/* Arabic Quranic Script */}
        <div className="py-4 text-right" dir="rtl">
          <p className="font-arabic-uthmani text-3xl sm:text-4xl lg:text-[42px] text-white leading-[2.45]">
            {isPlaying || audioProgress > 0 ? (
              <SyncedArabicVerseText
                text={scriptType === 'uthmani' ? verse.textUthmani : verse.textSimple}
                isActive={true}
                progress={audioProgress}
                variant="dark-card"
                segments={activeVerseTiming?.segments}
                currentTimeMs={activeCurrentTimeMs}
              />
            ) : scriptType === 'uthmani' ? (
              renderHighlightedArabicVerse(
                verse.textUthmani,
                verse.textSimple,
                searchHighlightQuery
              )
            ) : (
              renderHighlightedArabicVerse(
                verse.textSimple,
                verse.textSimple,
                searchHighlightQuery
              )
            )}
          </p>
        </div>

        {/* Translations & Audio Tilawah Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-[#C7A56B]/25">
          <div className={`${isPlaying || audioProgress > 0 ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-3`}>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-widest text-[#E5C384]">
                  Terjemahan Resmi Kementerian Agama RI
                </span>
              </div>
              <p className="text-base text-white leading-relaxed mt-1">
                {isPlaying || audioProgress > 0 ? (
                  <SyncedTranslationText
                    text={verse.translationId}
                    isActive={true}
                    progress={activeSegmentState.wordProgress}
                    variant="dark-card"
                  />
                ) : (
                  renderHighlightedTranslationText(verse.translationId, searchHighlightQuery)
                )}
              </p>
            </div>
            {verse.translationEn && !(isPlaying || audioProgress > 0) && (
              <div>
                <span className="text-[11px] uppercase tracking-widest text-[#B8D7F7]">
                  Terjemahan Inggris (Sahih International)
                </span>
                <p className="text-sm text-[#E5DEC9] italic leading-relaxed mt-1">
                  {verse.translationEn}
                </p>
              </div>
            )}
          </div>

          {!(isPlaying || audioProgress > 0) && (
            <div className="lg:col-span-4 bg-[#032A21]/90 rounded-xl p-4 border border-[#C7A56B]/30 space-y-3 no-print">
              <div className="flex items-center justify-between text-xs text-[#F5DFB3]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Volume2 className="w-4 h-4" />
                  Audio Murattal
                </span>
                <span>{verse.wordCount} kata · {verse.letterCount} huruf</span>
              </div>
              <select
                value={selectedQari}
                onChange={(e) => {
                  setSelectedQari(e.target.value);
                  playbackTokenRef.current += 1;
                  stopProgressLoop();
                  if (audioElRef.current) audioElRef.current.pause();
                  pendingAutoPlayRef.current = false;
                  setIsPlaying(false);
                  setAudioProgress(0);
                  setAudioCurrentTime(0);
                  setAudioDuration(0);
                }}
                aria-label="Pilih Qari"
                className="w-full px-3 py-2 rounded-lg bg-[#063D30] border border-[#C7A56B]/35 text-xs text-white"
              >
                {QARI_OPTIONS.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handlePlayVerseAudio}
                className="w-full py-2.5 px-4 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#DFB76E] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Putar Tilawah Ayat</span>
              </button>
              <label className="flex items-center gap-2 text-[11px] text-[#E5DEC9] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  className="accent-[#C7A56B] rounded cursor-pointer"
                />
                <span>Lanjut otomatis &amp; tampilkan ayat berikutnya</span>
              </label>
              {autoAdvance && (navigation.nextKey || surah.number < 114) && (
                <p className="text-[11px] font-mono-data text-[#F5DFB3]">
                  Berikutnya: QS. {navigation.nextKey || `${surah.number + 1}:1`}
                </p>
              )}
              {detectedWaqaf.length > 0 && (
                <div className="pt-2 border-t border-[#C7A56B]/20 text-[11px] text-[#DFD8CA]">
                  Tanda Waqaf pada ayat ini:{' '}
                  {detectedWaqaf.map((w) => `${w.symbol} (${w.name})`).join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Learn Mode Quick Summary Banner when Learn Mode is Active */}
      {studyMode === 'learn' && (
        <section className="bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#B8D7F7]">
                Learn Mode · Ringkasan Mudah Dipahami
              </p>
              <h2 className="font-display text-2xl font-semibold text-white mt-0.5">
                Pesan Utama &amp; Konteks Kehidupan
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setStudyMode('scholar')}
              className="text-xs font-medium text-[#F5DFB3] hover:text-white underline cursor-pointer"
            >
              Beralih ke Scholar Mode (Analisis Kitab &amp; I&apos;rab Lengkap)
            </button>
          </div>
          <p className="text-sm text-[#EAF2FA] leading-relaxed">
            {curatedAnalysis
              ? curatedAnalysis.lessonsAndImplementation.coreMessage
              : tafsirs.find((t) => t.source.slug === 'kemenag-ri')?.coreExplanation.slice(0, 480) ||
                verse.translationId}
          </p>
          {curatedAnalysis && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#78A6D8]/30 text-xs">
              <div className="p-3.5 rounded-xl bg-[#063D30]/90 border border-[#72C2A8]/35">
                <span className="font-semibold text-[#F5DFB3]">Hikmah Keimanan</span>
                <p className="text-[#E4EDE9] mt-1">
                  {curatedAnalysis.lessonsAndImplementation.faithLesson}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#5A3E1B]/90 border border-[#E0BE7F]/35">
                <span className="font-semibold text-[#F5DFB3]">Contoh Keluarga &amp; Kerja</span>
                <p className="text-[#EFE1C6] mt-1">
                  {curatedAnalysis.lessonsAndImplementation.familyImpl}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0F464B]/90 border border-[#6CC2C7]/35">
                <span className="font-semibold text-[#B5ECEF]">Amalan Praktis</span>
                <p className="text-[#D4F0F2] mt-1">
                  {curatedAnalysis.lessonsAndImplementation.actionableDeed}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Module Navigation Tabs for Deep Verse Dissection (C - H) */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/40 rounded-xl no-print">
        {[
          { id: 'tafsir', label: `Komparasi Tafsir (${tafsirs.length})` },
          { id: 'kata', label: `Bedah Kata per Kata (${words.length})` },
          { id: 'bahasa', label: 'Analisis Bahasa Arab' },
          { id: 'asbab', label: 'Asbabun Nuzul' },
          { id: 'fiqh', label: 'Hukum & Mazhab' },
          { id: 'implementasi', label: 'Pelajaran & Catatan' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id as typeof activeSubTab)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === tab.id
                ? 'bg-[#C7A56B] text-[#022C22] shadow-sm'
                : 'text-[#DFD8CA] hover:text-white hover:bg-[#0A4E3E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* C. BEDAH KATA PER KATA */}
      {activeSubTab === 'kata' && (
        <section className="space-y-6">
          <div className="bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6">
            <h2 className="font-display text-2xl font-semibold text-white">
              Bedah Kata per Kata (Morfologi &amp; Nahwu-Sharaf)
            </h2>
            <p className="text-xs text-[#CCE0F5] mt-1">
              Klik kata Arab untuk memeriksa transliterasi, akar kata, wazan, i&apos;rab, dan putar pengucapan per kata.
            </p>

            {/* Interactive RTL Word Strip */}
            <div className="flex flex-wrap flex-row-reverse gap-3 mt-5">
              {words.map((w, idx) => {
                const isSelected = selectedWord?.position === w.position;
                const tone = jewelCycle[idx % jewelCycle.length];
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setSelectedWordPos(w.position);
                      handlePlayWordAudio(w.audioUrl);
                    }}
                    className={`px-4 py-3 rounded-xl border text-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#C7A56B] text-[#022C22] border-[#F5DFB3] shadow-md font-semibold'
                        : `${tone.surface} text-white`
                    }`}
                  >
                    <div className="font-arabic-uthmani text-2xl leading-relaxed">{w.textUthmani}</div>
                    <div className={`text-[11px] font-mono-data mt-1 ${isSelected ? 'text-[#143D32]' : 'opacity-85'}`}>
                      {w.transliteration || '-'}
                    </div>
                    <div className="text-[11px] mt-0.5 max-w-[140px] truncate">
                      {w.translationId || w.translationEn || '-'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedWord && (
            <div className="bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C7A56B]/30 pb-4">
                <div className="flex items-center gap-4">
                  <span className="font-arabic-uthmani text-4xl text-[#F5DFB3]">
                    {selectedWord.textUthmani}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Kata ke-{selectedWord.position} · {selectedWord.transliteration || '—'}
                    </div>
                    <div className="text-xs text-[#CFE0D9]">
                      Status Verifikasi: {selectedWord.verificationStatus} · Teks Imla&apos;i:{' '}
                      {selectedWord.textImlaei}
                    </div>
                  </div>
                </div>
                {selectedWord.audioUrl && (
                  <button
                    type="button"
                    onClick={() => handlePlayWordAudio(selectedWord.audioUrl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dengar Lafaz Kata</span>
                  </button>
                )}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#143658]/90 border border-[#78A6D8]/40">
                  <dt className="text-[#B8D7F7] font-semibold">Arti Kontekstual</dt>
                  <dd className="text-white mt-1">
                    {selectedWord.contextualMeaning || selectedWord.translationEn || 'Belum tersedia'}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#5A3E1B]/90 border border-[#E0BE7F]/40">
                  <dt className="text-[#F5DFB3] font-semibold">Akar Kata (Root)</dt>
                  <dd className="text-white mt-1 font-arabic-standard text-base">
                    {selectedWord.rootArabic || 'Belum ditautkan (DRAFT)'}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#0F464B]/90 border border-[#6CC2C7]/40">
                  <dt className="text-[#B5ECEF] font-semibold">Jenis Kata (Isim/Fi&apos;il/Harf)</dt>
                  <dd className="text-white mt-1">
                    {selectedWord.posTag || 'Belum terverifikasi'}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#54212D]/90 border border-[#D994A2]/40">
                  <dt className="text-[#F6C8D1] font-semibold">Wazan &amp; Bentuk</dt>
                  <dd className="text-white mt-1">
                    {selectedWord.wazan || 'Belum terverifikasi'}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#252B54]/90 border border-[#969CE0]/40">
                  <dt className="text-[#CFD3FA] font-semibold">Bilangan &amp; Gender Gramatikal</dt>
                  <dd className="text-white mt-1">
                    {selectedWord.grammaticalNumber || '—'} / {selectedWord.grammaticalGender || '—'}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#032A21]/90 border border-[#72C2A8]/40">
                  <dt className="text-[#F5DFB3] font-semibold">Kedudukan I&apos;rab &amp; Fungsi Nahwu</dt>
                  <dd className="text-white mt-1">
                    {selectedWord.irabCase || '—'} {selectedWord.nahwuRole ? `— ${selectedWord.nahwuRole}` : ''}
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-[#C7A56B]/30 text-xs text-[#DFD8CA]">
                <strong className="text-[#F5DFB3]">Referensi Kamus:</strong> {selectedWord.dictionaryRef}
              </div>
            </div>
          )}
        </section>
      )}

      {/* D. ANALISIS BAHASA ARAB */}
      {activeSubTab === 'bahasa' && (
        <section className="bg-[#252B54] dark:bg-[#1C2142] border border-[#969CE0]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#F5DFB3]">
              Ilmu Bahasa Arab &amp; Sastra Al-Qur&apos;an
            </p>
            <h2 className="font-display text-2xl font-semibold text-white mt-1">
              Analisis Nahwu, Sharaf, I&apos;rab, dan Balaghah
            </h2>
          </div>

          {curatedAnalysis ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              {[
                { title: 'Analisis Nahwu (Sintaksis)', content: curatedAnalysis.arabicAnalysis.nahwu },
                { title: 'Analisis Sharaf (Morfologi)', content: curatedAnalysis.arabicAnalysis.sharaf },
                { title: 'Ringkasan I\'rab Ayat', content: curatedAnalysis.arabicAnalysis.irabSummary, arabic: true },
                { title: 'Balaghah & Gaya Bahasa', content: curatedAnalysis.arabicAnalysis.balaghah },
                { title: 'Ilmu Ma\'ani', content: curatedAnalysis.arabicAnalysis.maani },
                { title: 'Ilmu Bayan', content: curatedAnalysis.arabicAnalysis.bayan },
                { title: 'Ilmu Badi\'', content: curatedAnalysis.arabicAnalysis.badi },
                { title: 'Pemilihan Kosakata & Penekanan Makna', content: curatedAnalysis.arabicAnalysis.vocabularyChoice },
              ].map((block, idx) => {
                const tone = jewelCycle[idx % jewelCycle.length];
                return (
                  <div
                    key={block.title}
                    className={`p-4 rounded-xl border ${tone.surface}`}
                  >
                    <h3 className={`text-xs uppercase tracking-wider font-semibold ${tone.accent}`}>
                      {block.title}
                    </h3>
                    <p
                      className={`mt-2 leading-relaxed text-[#F8F5EC] ${
                        block.arabic ? 'font-arabic-standard text-lg text-right' : 'text-sm'
                      }`}
                    >
                      {block.content}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-[#5A3E1B] border border-[#E0BE7F]/45 space-y-3">
              <div className="text-xs font-mono-data font-semibold text-[#F5DFB3]">
                STATUS KURASI: DRAFT — Menunggu Verifikasi Reviewer Bahasa Arab
              </div>
              <p className="text-sm text-[#EFE1C6] leading-relaxed">
                Prinsip integritas ilmiah platform melarang pembuatan analisis i&apos;rab dan balaghah secara
                spekulatif tanpa rujukan kitab nahwu mu&apos;tabar. Untuk ayat QS. {verse.verseKey}, analisis
                kata-per-kata dasar tersedia di tab &ldquo;Bedah Kata per Kata&rdquo;, dan catatan i&apos;rab
                ringkas para imam dapat diperiksa pada tab &ldquo;Komparasi Tafsir&rdquo; (khususnya Tafsir
                Al-Jalalayn dan Al-Qurthubi). Peneliti atau Reviewer Bahasa Arab dapat mengajukan analisis
                terkurasi melalui Panel Kontrol Editorial.
              </p>
            </div>
          )}
        </section>
      )}

      {/* E. KOMPARASI 6 TAFSIR */}
      {activeSubTab === 'tafsir' && (
        <section className="space-y-6">
          <div className="bg-[#0F464B] dark:bg-[#0B373B] border border-[#6CC2C7]/45 text-[#F8F5EC] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                Komparasi Enam Kitab Tafsir Mu&apos;tabar
              </h2>
              <p className="text-xs text-[#C8EBED] mt-1">
                Seluruh kutipan bersumber langsung dari teks kitab digital yang terverifikasi, tanpa mengarang halaman atau riwayat.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTafsirSlug('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedTafsirSlug === 'all'
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                    : 'bg-[#063D30] border border-[#C7A56B]/30 text-[#DFD8CA] hover:text-white'
                }`}
              >
                Semua ({tafsirs.length})
              </button>
              {tafsirs.map((t) => (
                <button
                  key={t.source.slug}
                  type="button"
                  onClick={() => setSelectedTafsirSlug(t.source.slug)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedTafsirSlug === t.source.slug
                      ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                      : 'bg-[#063D30] border border-[#C7A56B]/30 text-[#DFD8CA] hover:text-white'
                  }`}
                >
                  {t.source.title.split('(')[0].replace('Tafsir ', '').trim()}
                </button>
              ))}
            </div>
          </div>

          {tafsirs.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#143658] border border-[#78A6D8]/45 text-sm text-[#EAF2FA]">
              Data tafsir untuk ayat ini sedang dimuat atau belum tersedia dari sumber API eksternal.
            </div>
          ) : (
            <div className="space-y-5">
              {tafsirs
                .filter((t) => selectedTafsirSlug === 'all' || t.source.slug === selectedTafsirSlug)
                .map((t, idx) => {
                  const tone = jewelCycle[idx % jewelCycle.length];
                  return (
                    <article
                      key={t.id}
                      className={`border rounded-2xl p-6 space-y-4 text-[#F8F5EC] ${tone.surface}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3">
                        <div>
                          <p className={`text-xs font-semibold ${tone.accent}`}>
                            {t.source.methodology} · {t.source.era}
                          </p>
                          <h3 className="font-display text-2xl font-semibold text-white mt-0.5">
                            {t.source.title}
                          </h3>
                          <p className={`text-xs ${tone.sub}`}>
                            Penulis: {t.source.author}
                          </p>
                        </div>
                        {t.source.arabicTitle && (
                          <span className="font-arabic-standard text-lg text-[#F5DFB3]">
                            {t.source.arabicTitle}
                          </span>
                        )}
                      </div>

                      <div className="space-y-3">
                        <p
                          className={`text-sm leading-relaxed text-[#F8F5EC] whitespace-pre-line ${
                            t.language === 'ar' ? 'font-arabic-standard text-xl text-right' : ''
                          }`}
                        >
                          {t.coreExplanation}
                        </p>

                        {t.arabicExcerpt && t.language !== 'ar' && (
                          <details className="pt-2">
                            <summary className="text-xs font-semibold text-[#F5DFB3] cursor-pointer">
                              Tampilkan Naskah Kitab Arab Asli
                            </summary>
                            <p className={`mt-3 p-4 rounded-xl border font-arabic-standard text-xl text-right leading-[2.2] text-white ${tone.inner}`}>
                              {t.arabicExcerpt}
                            </p>
                          </details>
                        )}
                      </div>

                      <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/15 text-xs ${tone.sub}`}>
                        <div>
                          <span className={`font-semibold ${tone.accent}`}>
                            Dalil &amp; Metodologi:{' '}
                          </span>
                          {t.evidenceDalil}
                        </div>
                        <div>
                          <span className={`font-semibold ${tone.accent}`}>
                            Komparasi Penafsiran:{' '}
                          </span>
                          {t.similaritiesNotes} {t.differencesNotes}
                        </div>
                      </div>

                      <div className="text-[11px] font-mono-data text-[#F5DFB3]/90">
                        Rujukan Terverifikasi: {t.volumePageRef} · Status: {t.verificationStatus}
                      </div>
                    </article>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* F. ASBABUN NUZUL */}
      {activeSubTab === 'asbab' && (
        <section className="bg-[#54212D] dark:bg-[#431923] border border-[#D994A2]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#F6C8D1]">
              Verifikasi Riwayat Sebab Turunnya Ayat
            </p>
            <h2 className="font-display text-2xl font-semibold text-white mt-1">
              Asbabun Nuzul QS. {verse.verseKey}
            </h2>
          </div>

          <div className="p-5 rounded-xl bg-[#36131C]/85 border border-[#D994A2]/35">
            <p className="text-base font-medium text-white leading-relaxed">
              {asbab.narrationText}
            </p>
          </div>

          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-[#143658]/90 border border-[#78A6D8]/35">
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#B8D7F7]">
                Peristiwa &amp; Kronologi
              </dt>
              <dd className="text-[#EAF2FA] mt-1">
                {asbab.historicalEvent} ({asbab.chronology})
              </dd>
            </div>
            <div className="p-4 rounded-xl bg-[#063D30]/90 border border-[#72C2A8]/35">
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                Tokoh &amp; Sahabat Perawi
              </dt>
              <dd className="text-[#E4EDE9] mt-1">
                Tokoh: {asbab.figuresInvolved} · Perawi: {asbab.narratorCompanion}
              </dd>
            </div>
            <div className="p-4 rounded-xl bg-[#5A3E1B]/90 border border-[#E0BE7F]/35">
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                Sumber Kitab &amp; Status Sanad
              </dt>
              <dd className="text-[#EFE1C6] mt-1">
                {asbab.sourceBook} · {asbab.sanadStatus} (Penilaian: {asbab.hadithScholarGrade})
              </dd>
            </div>
            <div className="p-4 rounded-xl bg-[#252B54]/90 border border-[#969CE0]/35">
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#CFD3FA]">
                Catatan Perbedaan Pendapat Ulama
              </dt>
              <dd className="text-[#E0E3FA] mt-1">{asbab.scholarlyDifferences}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* G. HUKUM DAN KANDUNGAN SYARIAT */}
      {activeSubTab === 'fiqh' && (
        <section className="bg-[#0F464B] dark:bg-[#0B373B] border border-[#6CC2C7]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#B5ECEF]">
              Fiqh Muqarin &amp; Istinbath Syariat
            </p>
            <h2 className="font-display text-2xl font-semibold text-white mt-1">
              Hukum, Adab Syariat &amp; Komparasi Pendapat Mazhab
            </h2>
          </div>

          {curatedAnalysis ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#063D30] border border-[#C7A56B]/40">
                <span className="text-xs font-semibold text-[#F5DFB3]">
                  Ranah Pembahasan: {curatedAnalysis.fiqhAndSharia.domain}
                </span>
                <p className="text-sm text-white mt-1.5 leading-relaxed">
                  {curatedAnalysis.fiqhAndSharia.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {curatedAnalysis.fiqhAndSharia.madhhabOpinions.map((m, idx) => {
                  const tone = jewelCycle[idx % jewelCycle.length];
                  return (
                    <div
                      key={m.madhhab}
                      className={`p-5 rounded-xl border space-y-2 ${tone.surface}`}
                    >
                      <h3 className={`font-display text-xl font-semibold ${tone.accent}`}>
                        Mazhab {m.madhhab}
                      </h3>
                      <p className="text-sm text-white leading-relaxed">
                        {m.opinion}
                      </p>
                      <p className={`text-xs ${tone.sub}`}>
                        <strong className="text-[#F5DFB3]">Dalil:</strong> {m.dalil}
                      </p>
                      <p className="text-[11px] font-mono-data text-[#F5DFB3]/90">
                        Referensi: {m.reference}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-[#5A3E1B] border border-[#E0BE7F]/45 space-y-2 text-sm text-[#EFE1C6]">
              <p>
                <strong className="text-[#F5DFB3]">Catatan Kajian Fiqh:</strong> Rujukan istinbath hukum ayat QS. {verse.verseKey}{' '}
                dapat ditelaah secara autentik melalui <em>Tafsir Al-Jami&apos; li Ahkam Al-Qur&apos;an</em>{' '}
                (Imam Al-Qurthubi) pada tab Komparasi Tafsir.
              </p>
              <p className="text-xs text-[#F0D9AA]">
                Status kurasi ringkasan 4 mazhab terstruktur untuk ayat ini: DRAFT (menunggu peninjauan ahli fiqh).
              </p>
            </div>
          )}
        </section>
      )}

      {/* H. PELAJARAN, IMPLEMENTASI & CATATAN PRIBADI */}
      {activeSubTab === 'implementasi' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#E5C384]">
                Pemisahan Metodologis: Pengembangan Praktis &amp; Refleksi
              </p>
              <h2 className="font-display text-2xl font-semibold text-white mt-1">
                Pelajaran &amp; Implementasi Kehidupan
              </h2>
            </div>

            {curatedAnalysis ? (
              <div className="space-y-4 text-sm">
                <div className="p-4 rounded-xl bg-[#032A21]/90 border border-[#72C2A8]/35">
                  <span className="text-xs font-semibold text-[#F5DFB3]">
                    Pesan Utama
                  </span>
                  <p className="mt-1 text-white">
                    {curatedAnalysis.lessonsAndImplementation.coreMessage}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: 'Pelajaran Keimanan', val: curatedAnalysis.lessonsAndImplementation.faithLesson },
                    { label: 'Pelajaran Akhlak', val: curatedAnalysis.lessonsAndImplementation.moralLesson },
                    { label: 'Implementasi Keluarga', val: curatedAnalysis.lessonsAndImplementation.familyImpl },
                    { label: 'Implementasi Pekerjaan', val: curatedAnalysis.lessonsAndImplementation.workImpl },
                    { label: 'Implementasi Masyarakat', val: curatedAnalysis.lessonsAndImplementation.societyImpl },
                    { label: 'Amalan yang Dapat Dilakukan', val: curatedAnalysis.lessonsAndImplementation.actionableDeed },
                  ].map((item, idx) => {
                    const tone = jewelCycle[(idx + 1) % jewelCycle.length];
                    return (
                      <div key={item.label} className={`p-3.5 rounded-xl border ${tone.surface}`}>
                        <span className={`text-xs font-semibold ${tone.accent}`}>
                          {item.label}
                        </span>
                        <p className={`text-xs mt-1 leading-relaxed ${tone.sub}`}>
                          {item.val}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 rounded-xl bg-[#54212D]/90 border border-[#D994A2]/40 text-xs text-[#F2D9DF]">
                  <strong className="text-[#F5DFB3]">Refleksi Pribadi:</strong> {curatedAnalysis.lessonsAndImplementation.personalReflection}
                  <div className="mt-2 italic text-[#F6C8D1]">{curatedAnalysis.lessonsAndImplementation.methodologyNote}</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#E4EDE9]">
                <p>
                  <strong className="text-[#F5DFB3]">Terjemahan &amp; Pesan Inti:</strong> {verse.translationId}
                </p>
                <p className="text-xs text-[#CFE0D9]">
                  Catatan Metodologi: Bedakan selalu antara tafsir ayat dari kitab mu&apos;tabar (tab Komparasi Tafsir) dengan refleksi praktis pribadi yang Anda tulis di panel samping.
                </p>
              </div>
            )}
          </div>

          {/* Personal Research Notes & Munasabah Links */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-xl font-semibold text-white">
                Catatan Tadabbur &amp; Riset Pribadi
              </h3>

              {!firebaseUser ? (
                <div className="space-y-3 text-xs text-[#CCE0F5]">
                  <p>
                    Masuk dengan akun Google untuk menyimpan catatan tadabbur, riset akademik, dan
                    riwayat belajar ke database PostgreSQL pribadi Anda.
                  </p>
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="px-4 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Masuk dengan Google
                  </button>
                </div>
              ) : (
                <>
                  <form onSubmit={handleSubmitNote} className="space-y-3">
                    <select
                      value={noteType}
                      onChange={(e) => setNoteType(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0C223A] border border-[#78A6D8]/40 text-xs text-white"
                    >
                      <option value="tadabbur">Refleksi Pribadi (Tadabbur)</option>
                      <option value="research">Catatan Riset Ilmiah</option>
                      <option value="family">Rencana Implementasi Keluarga</option>
                      <option value="work">Rencana Implementasi Pekerjaan</option>
                    </select>
                    <textarea
                      rows={3}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Tulis catatan refleksi atau temuan penelitian Anda tentang ayat ini..."
                      className="w-full px-3 py-2 rounded-lg bg-[#0C223A] border border-[#78A6D8]/40 text-xs text-white placeholder:text-[#9BB9D8]"
                    />
                    <button
                      type="submit"
                      disabled={savingNote || !noteInput.trim()}
                      className="px-4 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {savingNote ? 'Menyimpan...' : 'Simpan Catatan'}
                    </button>
                  </form>

                  <div className="space-y-2 pt-2 border-t border-[#78A6D8]/30">
                    {verseNotes.length === 0 ? (
                      <p className="text-xs text-[#CCE0F5]">
                        Belum ada catatan pribadi untuk ayat ini.
                      </p>
                    ) : (
                      verseNotes.map((n) => (
                        <div
                          key={n.id}
                          className="p-3 rounded-lg bg-[#0C223A]/90 border border-[#78A6D8]/25 flex items-start justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#F5DFB3] uppercase">
                              {n.noteType}
                            </span>
                            <p className="text-white mt-1">{n.content}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteNote(n.id)}
                            className="text-[#CCE0F5] hover:text-red-300 cursor-pointer"
                            title="Hapus catatan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            {relatedLinks.length > 0 && (
              <div className="bg-[#252B54] dark:bg-[#1C2142] border border-[#969CE0]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-white">
                  Munasabah &amp; Ayat Terkait
                </h3>
                {relatedLinks.map((link) => {
                  const otherKey =
                    link.sourceVerseKey === verse.verseKey
                      ? link.targetVerseKey
                      : link.sourceVerseKey;
                  return (
                    <div
                      key={link.id}
                      className="p-3.5 rounded-xl bg-[#171B38]/90 border border-[#969CE0]/30 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {link.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate('verse', { verseKey: otherKey })}
                          className="font-mono-data text-[#F5DFB3] hover:text-white underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Buka {otherKey} →
                        </button>
                      </div>
                      <p className="text-[#D6DAFA]">{link.explanation}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
