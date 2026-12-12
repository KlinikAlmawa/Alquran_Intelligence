import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Pause,
  Play,
  Printer,
  RefreshCw,
  Square,
  Volume2,
} from 'lucide-react';
import { SurahSummary, VerseRecord, WorkspaceTab } from '../types/quran';
import { useAuth } from '../context/AuthContext';
import { AyahRosette } from './IslamicOrnament';
import {
  QARI_OPTIONS,
  SyncedArabicVerseText,
  SyncedTranslationText,
  VerseAudioTiming,
  buildVerseAudioUrl,
  resolveAudioSegmentState,
} from '../utils/syncedTranslation';

interface SurahDetailViewProps {
  surahId: number;
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

export const SurahDetailView: React.FC<SurahDetailViewProps> = ({ surahId, onNavigate }) => {
  const { bookmarks, toggleBookmark } = useAuth();
  const [surah, setSurah] = useState<SurahSummary | null>(null);
  const [verses, setVerses] = useState<VerseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scriptType, setScriptType] = useState<'uthmani' | 'simple'>('uthmani');
  const [showEnglish, setShowEnglish] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [selectedQari, setSelectedQari] = useState<string>(QARI_OPTIONS[0].id);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [timingsMap, setTimingsMap] = useState<Record<string, VerseAudioTiming>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const versesRef = useRef<VerseRecord[]>([]);
  const autoAdvanceRef = useRef(autoAdvance);
  const selectedQariRef = useRef(selectedQari);
  const surahIdRef = useRef(surahId);
  const rafRef = useRef<number | null>(null);
  const verseCardRefs = useRef<Record<string, HTMLElement | null>>({});
  const playbackTokenRef = useRef(0);
  const timingsCacheRef = useRef<Record<string, Record<string, VerseAudioTiming>>>({});
  const timingsPromiseRef = useRef<Record<string, Promise<Record<string, VerseAudioTiming>>>>({});

  useEffect(() => {
    versesRef.current = verses;
  }, [verses]);

  useEffect(() => {
    autoAdvanceRef.current = autoAdvance;
  }, [autoAdvance]);

  useEffect(() => {
    selectedQariRef.current = selectedQari;
  }, [selectedQari]);

  useEffect(() => {
    surahIdRef.current = surahId;
  }, [surahId]);

  const ensureTimingsFor = useCallback(
    (targetSurahId: number, qariId: string): Promise<Record<string, VerseAudioTiming>> => {
      const cacheKey = `${targetSurahId}:${qariId}`;
      const cached = timingsCacheRef.current[cacheKey];
      if (cached) {
        if (targetSurahId === surahIdRef.current && qariId === selectedQariRef.current) {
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
          if (targetSurahId === surahIdRef.current && qariId === selectedQariRef.current) {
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
    setTimingsMap(timingsCacheRef.current[`${surahId}:${selectedQari}`] || {});
    void ensureTimingsFor(surahId, selectedQari);
  }, [surahId, selectedQari, ensureTimingsFor]);

  const stopProgressLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const syncAudioMetrics = useCallback((expectedToken?: number) => {
    if (expectedToken !== undefined && playbackTokenRef.current !== expectedToken) return;
    const audio = audioRef.current;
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
        const audio = audioRef.current;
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

  const stopAudio = useCallback(() => {
    playbackTokenRef.current += 1;
    stopProgressLoop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onloadedmetadata = null;
    }
    setPlayingKey(null);
    setIsPaused(false);
    setAudioProgress(0);
    setAudioCurrentTime(0);
    setAudioDuration(0);
  }, [stopProgressLoop]);

  const loadSurah = useCallback(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/surahs/${surahId}`, { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error((body && body.error) || 'Gagal memuat detail surah dari PostgreSQL.');
        }
        return body;
      })
      .then((data) => {
        if (!active) return;
        setSurah(data.surah);
        setVerses(data.verses || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Terjadi kesalahan saat memuat surah.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [surahId]);

  useEffect(() => {
    stopAudio();
    const cancel = loadSurah();
    return () => {
      cancel();
      stopAudio();
    };
  }, [loadSurah, stopAudio]);

  // Automatically scroll active verse into view when playingKey changes
  useEffect(() => {
    if (!playingKey) return;
    const el = verseCardRefs.current[playingKey];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [playingKey]);

  const startVerseAudio = useCallback(
    async (verse: VerseRecord, qariOverride?: string) => {
      const token = ++playbackTokenRef.current;
      const activeQari = qariOverride || selectedQariRef.current;

      stopProgressLoop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.ontimeupdate = null;
        audioRef.current.onloadedmetadata = null;
      }

      setPlayingKey(verse.verseKey);
      setIsPaused(false);
      setAudioProgress(0);
      setAudioCurrentTime(0);
      setAudioDuration(0);

      const loadedTimings = await ensureTimingsFor(verse.surahId, activeQari);
      if (playbackTokenRef.current !== token) return;

      const timing = loadedTimings[verse.verseKey];
      const srcUrl =
        timing?.audioUrl ||
        buildVerseAudioUrl(verse.surahId, verse.verseNumber, activeQari, verse.audioUrl);
      if (!srcUrl) return;

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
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
        if (autoAdvanceRef.current) {
          const list = versesRef.current;
          const idx = list.findIndex((item) => item.verseKey === verse.verseKey);
          const nextVerse = idx >= 0 && idx + 1 < list.length ? list[idx + 1] : null;
          if (nextVerse) {
            void startVerseAudio(nextVerse, activeQari);
            return;
          }
        }
        setPlayingKey(null);
        setIsPaused(false);
        setAudioProgress(0);
        setAudioCurrentTime(0);
      };

      audio.onerror = () => {
        if (playbackTokenRef.current !== token) return;
        stopProgressLoop();
        setPlayingKey(null);
        setIsPaused(false);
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
          setPlayingKey(null);
          setIsPaused(false);
          setAudioProgress(0);
        });
    },
    [ensureTimingsFor, startProgressLoop, stopProgressLoop, syncAudioMetrics]
  );

  const handlePlayAyah = (verse: VerseRecord) => {
    if (playingKey === verse.verseKey && audioRef.current) {
      if (audioRef.current.paused) {
        const activeToken = playbackTokenRef.current;
        setIsPaused(false);
        audioRef.current
          .play()
          .then(() => startProgressLoop(activeToken))
          .catch(() => {});
      } else {
        audioRef.current.pause();
        stopProgressLoop();
        syncAudioMetrics();
        setIsPaused(true);
      }
      return;
    }
    void startVerseAudio(verse);
  };

  if (loading) {
    return (
      <div className="py-12 space-y-6" role="status" aria-live="polite">
        <div className="flex items-center justify-center gap-3 text-sm text-[#063D30] dark:text-[#C7A56B]">
          <div className="w-5 h-5 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin" />
          <span>Memuat teks ayat dan tafsir ringkas surah dari PostgreSQL...</span>
        </div>
        <div className="space-y-4 animate-pulse">
          <div className="h-44 rounded-2xl bg-[#EAE4D7] dark:bg-[#042820]" />
          <div className="h-24 rounded-xl bg-[#EAE4D7] dark:bg-[#042820]" />
          <div className="h-64 rounded-xl bg-[#EAE4D7] dark:bg-[#042820]" />
        </div>
      </div>
    );
  }

  if (error || !surah) {
    return (
      <div className="p-8 rounded-xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4">
        <p className="text-sm text-red-700 dark:text-red-300">{error || 'Surah tidak ditemukan.'}</p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={loadSurah}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Coba Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('surahs')}
            className="px-4 py-2 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium cursor-pointer"
          >
            Kembali ke Direktori 114 Surah
          </button>
        </div>
      </div>
    );
  }

  const bookmarkSet = new Set(bookmarks.map((b) => b.verseKey));

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Surah Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <button
          type="button"
          onClick={() => onNavigate('surahs')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#063D30] dark:text-[#C7A56B] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Daftar 114 Surah</span>
        </button>

        <div className="flex items-center gap-2">
          {surah.number > 1 && (
            <button
              type="button"
              onClick={() => onNavigate('surah-detail', { surahId: surah.number - 1 })}
              className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white hover:border-[#C7A56B] cursor-pointer"
            >
              ← Surah {surah.number - 1}
            </button>
          )}
          {surah.number < 114 && (
            <button
              type="button"
              onClick={() => onNavigate('surah-detail', { surahId: surah.number + 1 })}
              className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white hover:border-[#C7A56B] cursor-pointer"
            >
              Surah {surah.number + 1} →
            </button>
          )}
        </div>
      </div>

      {/* Surah Header & Complete Metadata */}
      <section className="bg-[#063D30] text-[#F8F5EC] rounded-2xl p-7 lg:p-9 border border-[#C7A56B]/35 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#C7A56B]">
              Surah ke-{surah.number} · {surah.revelationType} · Urutan Wahyu #{surah.revelationOrder ?? '-'}
            </p>
            <h1 className="font-display text-4xl lg:text-5xl font-semibold text-white mt-1">
              {surah.nameLatin} — {surah.meaningId}
            </h1>
            <p className="text-xs text-[#DFD8CA] mt-2">
              Sumber: {surah.sourceDataset} · Status: {surah.verificationStatus}
            </p>
          </div>
          <div className="font-arabic-uthmani text-5xl text-[#C7A56B] text-right shrink-0">
            سُورَةُ {surah.nameArabic}
          </div>
        </div>

        {/* Structured Quantitative Metadata Strip */}
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-5 border-t border-[#C7A56B]/25 text-xs">
          <div>
            <dt className="text-[#B8C7C1]">Jumlah Ayat</dt>
            <dd className="font-mono-data text-lg font-semibold text-white mt-0.5">{surah.verseCount}</dd>
          </div>
          <div>
            <dt className="text-[#B8C7C1]">Jumlah Kata</dt>
            <dd className="font-mono-data text-lg font-semibold text-white mt-0.5">
              {surah.wordCount.toLocaleString('id-ID')}
            </dd>
          </div>
          <div>
            <dt className="text-[#B8C7C1]">Jumlah Huruf</dt>
            <dd className="font-mono-data text-lg font-semibold text-white mt-0.5">
              {surah.letterCount.toLocaleString('id-ID')}
            </dd>
          </div>
          <div>
            <dt className="text-[#B8C7C1]">Halaman Mushaf Madinah</dt>
            <dd className="font-mono-data text-lg font-semibold text-white mt-0.5">
              {surah.pageStart}–{surah.pageEnd}
            </dd>
          </div>
          <div>
            <dt className="text-[#B8C7C1]">Cakupan Juz</dt>
            <dd className="font-mono-data text-lg font-semibold text-white mt-0.5">
              {surah.juzStart === surah.juzEnd ? `Juz ${surah.juzStart}` : `Juz ${surah.juzStart}–${surah.juzEnd}`}
            </dd>
          </div>
          <div>
            <dt className="text-[#B8C7C1]">Hizb &amp; Rubu&apos;</dt>
            <dd className="font-mono-data text-sm font-semibold text-white mt-1">
              {surah.hizbRange} · {surah.rubuRange}
            </dd>
          </div>
        </dl>
      </section>

      {/* Scholarly Monograph Metadata */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
              Latar Belakang Penamaan &amp; Konteks Turunnya Wahyu
            </h2>
            <p className="text-sm text-[#2A3B34] dark:text-[#DCE5E0] leading-relaxed mt-2">
              {surah.namingBackground}
            </p>
            <p className="text-sm text-[#2A3B34] dark:text-[#DCE5E0] leading-relaxed mt-3">
              {surah.revelationContext}
            </p>
          </div>

          <div className="pt-4 border-t border-[#EAE4D7] dark:border-[#124538] grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                Hubungan dengan Surah Sebelumnya
              </h3>
              <p className="text-xs text-[#3B4C45] dark:text-[#C5D1CC] leading-relaxed mt-1.5">
                {surah.relationPrev}
              </p>
            </div>
            <div>
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                Hubungan dengan Surah Berikutnya
              </h3>
              <p className="text-xs text-[#3B4C45] dark:text-[#C5D1CC] leading-relaxed mt-1.5">
                {surah.relationNext}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
            Tema Utama &amp; Keutamaan
          </h2>
          <ul className="space-y-1.5 text-sm text-[#2A3B34] dark:text-[#DCE5E0]">
            {(surah.mainThemes || []).map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="text-[#C7A56B]">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-[#EAE4D7] dark:border-[#124538] space-y-2">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
              Riwayat Keutamaan Surah
            </h3>
            {surah.virtuesHadith && surah.virtuesHadith.length > 0 ? (
              surah.virtuesHadith.map((h, i) => (
                <div key={i} className="text-xs text-[#3B4C45] dark:text-[#C5D1CC] space-y-1">
                  <p className="italic">&ldquo;{h.text}&rdquo;</p>
                  <p className="text-[#7A6438] dark:text-[#C7A56B]">
                    {h.source} · Derajat: {h.grade}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
                Belum ada riwayat hadis keutamaan khusus yang terkurasi untuk surah ini dalam basis data lokal (keutamaan umum membaca Al-Qur&apos;an tetap berlaku).
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Mushaf Reading Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-xl p-4 no-print">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#5A6B63] dark:text-[#A9BBB3]">Rasm Teks:</span>
          <div className="flex items-center gap-1 p-1 bg-[#F2EDE1] dark:bg-[#022C22] rounded-lg">
            <button
              type="button"
              onClick={() => setScriptType('uthmani')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                scriptType === 'uthmani'
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
              }`}
            >
              Utsmani
            </button>
            <button
              type="button"
              onClick={() => setScriptType('simple')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                scriptType === 'simple'
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
              }`}
            >
              Standar Imla&apos;i
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedQari}
            onChange={(e) => {
              const nextQari = e.target.value;
              setSelectedQari(nextQari);
              selectedQariRef.current = nextQari;
              if (playingKey) {
                const activeVerse = verses.find((v) => v.verseKey === playingKey);
                if (activeVerse) {
                  startVerseAudio(activeVerse, nextQari);
                }
              }
            }}
            aria-label="Pilih Qari Tilawah"
            className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] bg-[#FBF9F5] dark:bg-[#022C22] text-xs font-medium text-[#14241E] dark:text-white cursor-pointer"
          >
            {QARI_OPTIONS.map((q) => (
              <option key={q.id} value={q.id}>
                {q.name}
              </option>
            ))}
          </select>
          {verses.length > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (playingKey && !isPaused) {
                    audioRef.current?.pause();
                    stopProgressLoop();
                    syncAudioMetrics();
                    setIsPaused(true);
                  } else if (playingKey && isPaused) {
                    const activeToken = playbackTokenRef.current;
                    setIsPaused(false);
                    audioRef.current
                      ?.play()
                      .then(() => startProgressLoop(activeToken))
                      .catch(() => {});
                  } else {
                    void startVerseAudio(verses[0]);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#063D30] text-white text-xs font-semibold hover:bg-[#0A5745] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {playingKey && !isPaused ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#C7A56B]" />
                    <span>Jeda Tilawah Surah</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#C7A56B]" />
                    <span>{playingKey && isPaused ? 'Lanjutkan Tilawah' : 'Putar Tilawah Surah'}</span>
                  </>
                )}
              </button>
              {playingKey && (
                <button
                  type="button"
                  onClick={stopAudio}
                  title="Hentikan tilawah"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white hover:border-[#C7A56B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>Hentikan</span>
                </button>
              )}
            </div>
          )}
          <label className="inline-flex items-center gap-2 text-xs text-[#3B4C45] dark:text-[#DCE5E0] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoAdvance}
              onChange={(e) => setAutoAdvance(e.target.checked)}
              className="accent-[#063D30] rounded cursor-pointer"
            />
            <span>Lanjut otomatis per ayat</span>
          </label>
          <button
            type="button"
            onClick={() => setShowEnglish((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white hover:border-[#C7A56B] cursor-pointer"
          >
            {showEnglish ? 'Sembunyikan Terjemahan Inggris' : 'Tampilkan Terjemahan Inggris'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white hover:border-[#C7A56B] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Basmalah Header (except Surah 1 and Surah 9) */}
      {surah.number !== 1 && surah.number !== 9 && (
        <div className="text-center py-4 font-arabic-uthmani text-3xl text-[#063D30] dark:text-[#C7A56B]">
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </div>
      )}

      {/* Full Verses List */}
      <section className="space-y-4">
        {verses.map((v) => {
          const isBookmarked = bookmarkSet.has(v.verseKey);
          const isActiveVerse = playingKey === v.verseKey;
          const isPlayingNow = isActiveVerse && !isPaused;
          const activeCurrentTimeMs = isActiveVerse ? audioCurrentTime * 1000 : 0;
          const activeTiming = isActiveVerse ? timingsMap[v.verseKey] : undefined;
          const activeSegState = isActiveVerse
            ? resolveAudioSegmentState(
                activeCurrentTimeMs,
                audioDuration * 1000,
                activeTiming?.segments,
                audioProgress
              )
            : null;
          const translationProgress = activeSegState ? activeSegState.wordProgress : audioProgress;

          return (
            <article
              key={v.verseKey}
              ref={(el) => {
                verseCardRefs.current[v.verseKey] = el;
              }}
              aria-current={isActiveVerse ? 'true' : undefined}
              className={`rounded-2xl p-6 space-y-4 border transition-all duration-300 ${
                isActiveVerse
                  ? 'bg-[#FBF6E8] dark:bg-[#084436] border-[#C7A56B] ring-2 ring-[#C7A56B]/55'
                  : 'bg-white dark:bg-[#042820] border-[#D8D0C0] dark:border-[#124538]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4D7] dark:border-[#124538] pb-3">
                <div className="flex items-center gap-3">
                  <AyahRosette number={v.verseNumber} />
                  <div className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                    <span className="font-mono-data font-semibold text-[#063D30] dark:text-white">
                      QS. {v.verseKey}
                    </span>{' '}
                    · Juz {v.juzNumber} · Hizb {v.hizbNumber} · Rubu&apos; {v.rubuNumber} · Hal.{' '}
                    {v.pageMadinah}
                    {v.sajdahType ? ' · Ayat Sajdah' : ''}
                    {isActiveVerse && (
                      <span className="ml-2 font-semibold text-[#7A6438] dark:text-[#F5DFB3]">
                        · {isPaused ? 'Tilawah Dijeda' : 'Sedang Dilantunkan'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => handlePlayAyah(v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActiveVerse
                        ? 'bg-[#063D30] border-[#C7A56B] text-white'
                        : 'border-[#D8D0C0] dark:border-[#124538] text-[#14241E] dark:text-white hover:border-[#C7A56B]'
                    }`}
                    title="Putar Audio Tilawah"
                  >
                    {isPlayingNow ? (
                      <Pause className="w-3.5 h-3.5 text-[#C7A56B]" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{isPlayingNow ? 'Jeda' : isActiveVerse ? 'Lanjut' : 'Tilawah'}</span>
                  </button>
                  {isActiveVerse && (
                    <button
                      type="button"
                      onClick={stopAudio}
                      title="Hentikan tilawah"
                      className="p-2 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-[#5A6B63] dark:text-[#A9BBB3] hover:border-[#C7A56B] cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleBookmark(v.verseKey, `${surah.nameLatin} ${v.verseKey}`)}
                    className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                      isBookmarked
                        ? 'bg-[#C7A56B]/20 border-[#C7A56B] text-[#7A6438] dark:text-[#C7A56B]'
                        : 'border-[#D8D0C0] dark:border-[#124538] text-[#5A6B63] dark:text-[#A9BBB3]'
                    }`}
                    title="Bookmark ayat"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('verse', { verseKey: v.verseKey })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#063D30] text-white text-xs font-semibold hover:bg-[#0A5745] transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Bedah Ayat</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div
                dir="rtl"
                className="font-arabic-uthmani text-2xl sm:text-3xl text-[#14241E] dark:text-[#F8F5EC] text-right pt-2 leading-[2.2]"
              >
                <SyncedArabicVerseText
                  text={scriptType === 'uthmani' ? v.textUthmani : v.textSimple}
                  isActive={isActiveVerse}
                  progress={audioProgress}
                  variant="light-card"
                  segments={activeTiming?.segments}
                  currentTimeMs={activeCurrentTimeMs}
                />
              </div>

              <div className="space-y-2.5 pt-2">
                <p className="text-sm sm:text-base text-[#23322C] dark:text-[#DCE5E0] leading-relaxed">
                  <SyncedTranslationText
                    text={v.translationId}
                    isActive={isActiveVerse}
                    progress={translationProgress}
                    variant="light-card"
                  />
                </p>
                {showEnglish && !playingKey && v.translationEn && (
                  <p className="text-xs sm:text-sm text-[#5A6B63] dark:text-[#A9BBB3] italic leading-relaxed">
                    {v.translationEn}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
