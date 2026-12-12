import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Headphones,
  MapPin,
  Maximize2,
  Pause,
  Play,
  ScrollText,
  Square,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { SurahSummary, WorkspaceTab } from '../types/quran';

interface ChronologyStage {
  id: number;
  orderIndex: number;
  periodPhase: string;
  yearLabel: string;
  title: string;
  arabicTitle: string | null;
  summary: string;
  historicalDetails: string;
  keyVerses: string[];
  keyFigures: string[];
  location: string | null;
  primarySources: string[];
}

interface HistoryAndMakkiyahProps {
  mode: 'history' | 'makkiyah';
  surahs: SurahSummary[];
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

const MAKKIYAH_MADANIYAH_EXCEPTIONS = [
  {
    surah: 'QS. Al-An\'am (6)',
    classification: 'Mayoritas Makkiyah',
    exception: 'Ayat 151–153 (dan beberapa ayat lain menurut sebagian ulama) diriwayatkan turun di Madinah atau memiliki riwayat khusus.',
    source: 'Al-Itqan fi Ulum Al-Qur\'an — As-Suyuthi, Jilid 1',
  },
  {
    surah: 'QS. Al-Hajj (22)',
    classification: 'Madaniyah (diperselisihkan)',
    exception: 'Mengandung ayat-ayat Makkiyah dan Madaniyah sekaligus; sebagian ayat turun malam hari, sebagian siang hari, sebagian saat safar dan muqim.',
    source: 'Al-Burhan fi Ulum Al-Qur\'an — Az-Zarkasyi',
  },
  {
    surah: 'QS. Al-Maidah (5:3)',
    classification: 'Madaniyah',
    exception: 'Turun secara geografis di Padang Arafah (kawasan Makkah) pada Haji Wada\' 10 H, tetapi berstatus Madaniyah karena turun sesudah Hijrah.',
    source: 'Shahih Al-Bukhari no. 45 & Mabahits fi Ulum Al-Qur\'an',
  },
  {
    surah: 'Surah Diperselisihkan (Al-Fatihah, Ar-Ra\'d, Ar-Rahman, Ash-Shaff, Al-Muthaffifin, Al-Insan, Al-Zalzalah, Al-Ikhlas)',
    classification: 'Khilaf Mu\'tabar',
    exception: 'Para ulama mencatat perbedaan riwayat sahabat dan tabi\'in mengenai status surah-surah ini antara Makkiyah dan Madaniyah.',
    source: 'Al-Itqan Bab Ma\'rifatil Makki wal Madani',
  },
];

const MAKKIYAH_CHARACTERISTICS = [
  {
    code: '01',
    title: 'Peneguhan Akidah Tauhid',
    detail: 'Peneguhan akidah tauhid, keesaan Allah, hari kebangkitan, serta gambaran surga dan neraka.',
  },
  {
    code: '02',
    title: 'Seruan Universal "Ya ayyuhan nas"',
    detail: 'Sering diawali seruan universal kepada seluruh manusia "Ya ayyuhan nas" (dengan beberapa pengecualian seperti QS. Al-Hajj).',
  },
  {
    code: '03',
    title: 'Ayat Pendek & Berirama Tegas',
    detail: 'Ayat dan surah cenderung pendek, berirama tegas, puitis, dan banyak menggunakan sumpah (aqsam).',
  },
  {
    code: '04',
    title: 'Kisah Nabi Terdahulu',
    detail: 'Memuat kisah para nabi terdahulu dan umat yang binasa untuk meneguhkan hati Rasulullah ﷺ dan kaum mukminin.',
  },
  {
    code: '05',
    title: 'Lafaz "Kalla" (كلّا)',
    detail: 'Setiap surah yang memiliki lafaz "Kalla" (muncul 33 kali dalam 15 surah di paruh akhir mushaf) adalah Makkiyah.',
  },
  {
    code: '06',
    title: 'Huruf Muqaththa\'ah',
    detail: 'Setiap surah yang diawali huruf muqaththa\'ah adalah Makkiyah, kecuali QS. Al-Baqarah dan QS. Ali \'Imran (serta khilaf pada QS. Ar-Ra\'d).',
  },
];

const MADANIYAH_CHARACTERISTICS = [
  {
    code: '01',
    title: 'Syariat & Tata Negara',
    detail: 'Penetapan hukum syariat terperinci: ibadah, muamalah, munakahat, waris, hudud, serta hukum tata negara.',
  },
  {
    code: '02',
    title: 'Seruan "Ya ayyuhalladzina amanu"',
    detail: 'Banyak diawali seruan khusus "Ya ayyuhalladzina amanu" (Wahai orang-orang yang beriman).',
  },
  {
    code: '03',
    title: 'Ayat Panjang & Argumentatif',
    detail: 'Ayat-ayat cenderung panjang dan argumentatif guna membina hukum sosial masyarakat madani di Madinah.',
  },
  {
    code: '04',
    title: 'Membongkar Sifat Munafik',
    detail: 'Membongkar karakter dan siasat golongan munafik (tidak terdapat kaum munafik di fase Makkah kecuali penyebutan pada QS. Al-\'Ankabut).',
  },
  {
    code: '05',
    title: 'Dialog bersama Ahlul Kitab',
    detail: 'Mengatur dialog teologis, akidah, dan hukum kemasyarakatan bersama Ahlul Kitab (Yahudi & Nasrani) di Madinah.',
  },
  {
    code: '06',
    title: 'Etika Jihad & Perjanjian Damai',
    detail: 'Mengatur izin, etika peperangan, pembagian ghanimah, serta perjanjian internasional umat Islam.',
  },
];

interface VoiceChunk {
  section: string;
  text: string;
}

function buildStageNarrationChunks(stage: ChronologyStage): VoiceChunk[] {
  const chunks: VoiceChunk[] = [
    {
      section: 'Pembuka Tahap',
      text: `Tahap ${stage.orderIndex}. ${stage.periodPhase}, ${stage.yearLabel}. ${stage.title}.`,
    },
  ];

  if (stage.summary?.trim()) {
    chunks.push({
      section: 'Ringkasan Fase',
      text: stage.summary.trim(),
    });
  }

  if (stage.historicalDetails?.trim()) {
    const sentences = stage.historicalDetails
      .trim()
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const sentence of sentences) {
      chunks.push({
        section: 'Rincian Historis',
        text: sentence,
      });
    }
  }

  const extraParts: string[] = [];
  if (stage.keyFigures.length > 0) {
    extraParts.push(`Tokoh kunci dalam fase ini: ${stage.keyFigures.join(', ')}.`);
  }
  if (stage.location?.trim()) {
    extraParts.push(`Lokasi historis: ${stage.location.trim()}.`);
  }
  if (extraParts.length > 0) {
    chunks.push({
      section: 'Tokoh & Lokasi',
      text: extraParts.join(' '),
    });
  }

  return chunks;
}

export const HistoryAndMakkiyahView: React.FC<HistoryAndMakkiyahProps> = ({
  mode,
  surahs,
  onNavigate,
}) => {
  const [stages, setStages] = useState<ChronologyStage[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<number>(1);
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [isHistoryPopupOpen, setIsHistoryPopupOpen] = useState(false);
  const popupBodyRef = useRef<HTMLDivElement | null>(null);

  // Timeline vertical flow state
  const [timelineMode, setTimelineMode] = useState<'flow' | 'static'>('flow');
  const [isFlowPaused, setIsFlowPaused] = useState(false);

  // Makkiyah & Madaniyah vertical flow state
  const [makkiyahFlowMode, setMakkiyahFlowMode] = useState<'flow' | 'static'>('flow');
  const [isMakkiyahFlowPaused, setIsMakkiyahFlowPaused] = useState(false);

  // Voice Narration Panel (Web Speech API) state
  const isVoiceSupported =
    typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined';
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [voiceRate, setVoiceRate] = useState<number>(1);
  const [autoAdvanceVoice, setAutoAdvanceVoice] = useState<boolean>(true);
  const [voiceChunks, setVoiceChunks] = useState<VoiceChunk[]>([]);
  const [voiceChunkIdx, setVoiceChunkIdx] = useState<number>(0);
  const [voiceStageOrder, setVoiceStageOrder] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const speechSessionRef = useRef<number>(0);
  const voiceRateRef = useRef<number>(voiceRate);
  const autoAdvanceRef = useRef<boolean>(autoAdvanceVoice);
  const voiceActiveRef = useRef<boolean>(false);
  const filteredStagesRef = useRef<ChronologyStage[]>([]);

  useEffect(() => {
    voiceRateRef.current = voiceRate;
  }, [voiceRate]);

  useEffect(() => {
    autoAdvanceRef.current = autoAdvanceVoice;
  }, [autoAdvanceVoice]);

  const stopVoice = useCallback(() => {
    speechSessionRef.current += 1;
    voiceActiveRef.current = false;
    if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation errors on older browsers
      }
    }
    setVoiceStatus('idle');
    setVoiceChunkIdx(0);
    setVoiceStageOrder(null);
    setVoiceChunks([]);
  }, []);

  const speakStage = useCallback(
    (stage: ChronologyStage, startIndex = 0, rateOverride?: number) => {
      if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
        setVoiceError('Browser Anda belum mendukung fitur narasi suara (Web Speech API).');
        return;
      }

      const synth = window.speechSynthesis;
      speechSessionRef.current += 1;
      const sessionId = speechSessionRef.current;

      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors
      }

      const chunks = buildStageNarrationChunks(stage);
      const safeStart = Math.max(0, Math.min(startIndex, Math.max(0, chunks.length - 1)));

      voiceActiveRef.current = true;
      setVoiceError(null);
      setVoiceStageOrder(stage.orderIndex);
      setVoiceChunks(chunks);
      setVoiceChunkIdx(safeStart);
      setVoiceStatus('playing');

      const pickVoice = () => {
        const voices = synth.getVoices();
        return (
          voices.find((v) => v.lang.toLowerCase() === 'id-id') ||
          voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ms')) ||
          null
        );
      };

      const speakIndex = (idx: number) => {
        if (speechSessionRef.current !== sessionId) return;

        if (idx >= chunks.length) {
          if (autoAdvanceRef.current) {
            const list = filteredStagesRef.current;
            const currentPos = list.findIndex((s) => s.orderIndex === stage.orderIndex);
            const nextStageItem =
              currentPos >= 0 && currentPos < list.length - 1 ? list[currentPos + 1] : null;
            if (nextStageItem) {
              setSelectedStageId(nextStageItem.orderIndex);
              speakStage(nextStageItem, 0, rateOverride);
              return;
            }
          }
          voiceActiveRef.current = false;
          setVoiceStatus('idle');
          setVoiceChunkIdx(0);
          setVoiceStageOrder(null);
          return;
        }

        const chunk = chunks[idx];
        const utter = new SpeechSynthesisUtterance(chunk.text);
        utter.lang = 'id-ID';
        utter.rate = rateOverride ?? voiceRateRef.current;
        utter.pitch = 1;
        const preferred = pickVoice();
        if (preferred) utter.voice = preferred;

        utter.onstart = () => {
          if (speechSessionRef.current !== sessionId) return;
          setVoiceChunkIdx(idx);
        };

        utter.onend = () => {
          if (speechSessionRef.current !== sessionId) return;
          speakIndex(idx + 1);
        };

        utter.onerror = (event) => {
          if (speechSessionRef.current !== sessionId) return;
          if (event.error === 'canceled' || event.error === 'interrupted') return;
          setVoiceError('Pemutaran narasi suara terhenti oleh sistem audio browser.');
          voiceActiveRef.current = false;
          setVoiceStatus('idle');
        };

        try {
          synth.speak(utter);
        } catch {
          if (speechSessionRef.current !== sessionId) return;
          setVoiceError('Tidak dapat memutar narasi suara pada perangkat ini.');
          voiceActiveRef.current = false;
          setVoiceStatus('idle');
        }
      };

      speakIndex(safeStart);
    },
    []
  );

  const handleTogglePlayPause = useCallback(
    (stage: ChronologyStage) => {
      if (!isVoiceSupported) {
        setVoiceError('Browser Anda belum mendukung pemutaran suara (Web Speech API).');
        return;
      }

      const synth = window.speechSynthesis;
      if (voiceStatus === 'playing' && voiceStageOrder === stage.orderIndex) {
        try {
          synth.pause();
          setVoiceStatus('paused');
        } catch {
          stopVoice();
        }
        return;
      }

      if (voiceStatus === 'paused' && voiceStageOrder === stage.orderIndex) {
        try {
          synth.resume();
          setVoiceStatus('playing');
        } catch {
          speakStage(stage, voiceChunkIdx);
        }
        return;
      }

      speakStage(stage, 0);
    },
    [isVoiceSupported, voiceStatus, voiceStageOrder, voiceChunkIdx, speakStage, stopVoice]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHistoryError(null);
    fetch('/api/history', { cache: 'no-store' })
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) {
          throw new Error((body && body.error) || 'Gagal memuat linimasa sejarah wahyu dari PostgreSQL.');
        }
        return body;
      })
      .then((d) => {
        if (!active) return;
        setStages(d.stages || []);
        if (d.stages?.length > 0) setSelectedStageId(d.stages[0].orderIndex);
      })
      .catch((err) => {
        if (!active) return;
        setHistoryError(err.message || 'Gagal memuat data sejarah wahyu.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  useEffect(() => {
    if (mode !== 'history') {
      setIsHistoryPopupOpen(false);
      stopVoice();
    }
  }, [mode, stopVoice]);

  useEffect(() => {
    return () => {
      stopVoice();
    };
  }, [stopVoice]);

  useEffect(() => {
    if (isHistoryPopupOpen && popupBodyRef.current) {
      popupBodyRef.current.scrollTop = 0;
    }
  }, [isHistoryPopupOpen, selectedStageId]);

  useEffect(() => {
    if (!isHistoryPopupOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsHistoryPopupOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isHistoryPopupOpen]);

  const filteredStages = useMemo(
    () => (phaseFilter === 'all' ? stages : stages.filter((s) => s.periodPhase === phaseFilter)),
    [phaseFilter, stages]
  );

  useEffect(() => {
    filteredStagesRef.current = filteredStages;
  }, [filteredStages]);

  const activeStage = stages.find((s) => s.orderIndex === selectedStageId) || filteredStages[0];
  const activeStageIndex = activeStage
    ? filteredStages.findIndex((s) => s.orderIndex === activeStage.orderIndex)
    : -1;
  const prevStage = activeStageIndex > 0 ? filteredStages[activeStageIndex - 1] : null;
  const nextStage =
    activeStageIndex >= 0 && activeStageIndex < filteredStages.length - 1
      ? filteredStages[activeStageIndex + 1]
      : null;

  const selectStage = useCallback(
    (orderIndex: number, openPopup = false) => {
      setSelectedStageId(orderIndex);
      if (openPopup) setIsHistoryPopupOpen(true);
      if (voiceActiveRef.current) {
        const target = stages.find((s) => s.orderIndex === orderIndex);
        if (target) speakStage(target, 0);
      }
    },
    [stages, speakStage]
  );

  const flowUnitStages = useMemo(() => {
    if (filteredStages.length === 0) return [];
    const repeatFactor =
      filteredStages.length <= 2 ? 3 : filteredStages.length <= 4 ? 2 : 1;
    const expanded: ChronologyStage[] = [];
    for (let r = 0; r < repeatFactor; r++) {
      expanded.push(...filteredStages);
    }
    return expanded;
  }, [filteredStages]);

  const flowDurationSec = Math.max(46, Math.round(flowUnitStages.length * 7.5));

  if (mode === 'makkiyah') {
    const makkiyahList = surahs.filter((s) => s.revelationType === 'Makkiyah');
    const madaniyahList = surahs.filter((s) => s.revelationType === 'Madaniyah');
    const isMakkiyahFlowActive = makkiyahFlowMode === 'flow';
    const makkiyahPauseClass = isMakkiyahFlowPaused ? 'surah-vertical-paused' : '';

    const exceptionColLeft = [
      MAKKIYAH_MADANIYAH_EXCEPTIONS[0],
      MAKKIYAH_MADANIYAH_EXCEPTIONS[2],
      MAKKIYAH_MADANIYAH_EXCEPTIONS[0],
      MAKKIYAH_MADANIYAH_EXCEPTIONS[2],
    ];
    const exceptionColRight = [
      MAKKIYAH_MADANIYAH_EXCEPTIONS[1],
      MAKKIYAH_MADANIYAH_EXCEPTIONS[3],
      MAKKIYAH_MADANIYAH_EXCEPTIONS[1],
      MAKKIYAH_MADANIYAH_EXCEPTIONS[3],
    ];

    const renderMakkiyahSurahCard = (s: SurahSummary, isClone = false) => (
      <button
        key={`makki-${isClone ? 'clone-' : ''}${s.number}`}
        type="button"
        tabIndex={isClone ? -1 : undefined}
        onClick={() => onNavigate('surah-detail', { surahId: s.number })}
        className="w-full text-left p-3 rounded-xl bg-[#063D30] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 transition-colors cursor-pointer group flex items-center justify-between gap-2 shrink-0"
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">
            <span className="font-mono-data tabular-nums mr-1">{s.number}.</span>
            {s.nameLatin}
          </div>
          <div className="text-[11px] text-[#B8DFD2] group-hover:text-[#143D32] truncate">
            {s.meaningId} · {s.verseCount} ayat
          </div>
        </div>
        <span className="font-arabic-standard text-base text-[#E5C384] group-hover:text-[#022C22] shrink-0">
          {s.nameArabic}
        </span>
      </button>
    );

    const renderMadaniyahSurahCard = (s: SurahSummary, isClone = false) => (
      <button
        key={`madani-${isClone ? 'clone-' : ''}${s.number}`}
        type="button"
        tabIndex={isClone ? -1 : undefined}
        onClick={() => onNavigate('surah-detail', { surahId: s.number })}
        className="w-full text-left p-3 rounded-xl bg-[#5A3E1B] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#E0BE7F]/45 transition-colors cursor-pointer group flex items-center justify-between gap-2 shrink-0"
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">
            <span className="font-mono-data tabular-nums mr-1">{s.number}.</span>
            {s.nameLatin}
          </div>
          <div className="text-[11px] text-[#EFE1C6] group-hover:text-[#143D32] truncate">
            {s.meaningId} · {s.verseCount} ayat
          </div>
        </div>
        <span className="font-arabic-standard text-base text-[#FFE8BC] group-hover:text-[#022C22] shrink-0">
          {s.nameArabic}
        </span>
      </button>
    );

    return (
      <div className="space-y-8">
        <div className="border-b border-[#D8D0C0] dark:border-[#124538] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
              Ilmu Nuzul &amp; Periodisasi Wahyu
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#063D30] dark:text-white mt-1">
              Klasifikasi Makkiyah dan Madaniyah
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isMakkiyahFlowActive && (
              <button
                type="button"
                onClick={() => setIsMakkiyahFlowPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#E5C384] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {isMakkiyahFlowPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lanjutkan Aliran Panel</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Jeda Aliran Panel</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMakkiyahFlowMode((m) => (m === 'flow' ? 'static' : 'flow'))}
              className="px-4 py-2 rounded-lg bg-[#063D30] hover:bg-[#0A5745] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {isMakkiyahFlowActive ? 'Tampilan Statis' : 'Alirkan Panel ke Atas'}
            </button>
          </div>
        </div>

        {/* Two Comparative Columns — Moving Upward Slowly & Elegantly */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Karakteristik Makkiyah */}
          <div className="bg-[#063D30] dark:bg-[#084C3C] border border-[#C7A56B]/55 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#C7A56B]/30 pb-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  Karakteristik Makkiyah ({makkiyahList.length} Surah)
                </h2>
                <p className="text-[11px] font-mono-data text-[#C7A56B] mt-0.5">
                  {isMakkiyahFlowActive ? 'Panel bergerak ke atas pelan · Sentuh untuk menjeda' : 'Tampilan daftar statis'}
                </p>
              </div>
              <span className="font-arabic-standard text-xl text-[#E5C384] shrink-0">المكي</span>
            </div>

            {isMakkiyahFlowActive ? (
              <div className={`surah-vertical-col h-[340px] sm:h-[370px] rounded-xl bg-[#032A21]/60 border border-[#C7A56B]/25 px-3 py-2 ${makkiyahPauseClass}`}>
                <div className="surah-vertical-track" style={{ animationDuration: '48s' }}>
                  <div className="flex flex-col gap-3 pb-3">
                    {MAKKIYAH_CHARACTERISTICS.map((item) => (
                      <div
                        key={`mak-char-${item.code}`}
                        className="p-4 rounded-xl bg-[#043328] border border-[#72C2A8]/35 space-y-1 shrink-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#F5DFB3]">{item.title}</span>
                          <span className="font-mono-data tabular-nums text-[#9EF0D1]">{item.code}</span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#E4EDE9] leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                  <div aria-hidden="true" className="surah-vertical-clone flex flex-col gap-3 pb-3">
                    {MAKKIYAH_CHARACTERISTICS.map((item) => (
                      <div
                        key={`mak-char-clone-${item.code}`}
                        className="p-4 rounded-xl bg-[#043328] border border-[#72C2A8]/35 space-y-1 shrink-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#F5DFB3]">{item.title}</span>
                          <span className="font-mono-data tabular-nums text-[#9EF0D1]">{item.code}</span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#E4EDE9] leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {MAKKIYAH_CHARACTERISTICS.map((item) => (
                  <div
                    key={`mak-static-${item.code}`}
                    className="p-3.5 rounded-xl bg-[#043328] border border-[#72C2A8]/35 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F5DFB3]">{item.title}</span>
                      <span className="font-mono-data tabular-nums text-[#9EF0D1]">{item.code}</span>
                    </div>
                    <p className="text-xs text-[#E4EDE9] leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Karakteristik Madaniyah */}
          <div className="bg-[#143658] dark:bg-[#19426B] border border-[#78A6D8]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#78A6D8]/30 pb-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  Karakteristik Madaniyah ({madaniyahList.length} Surah)
                </h2>
                <p className="text-[11px] font-mono-data text-[#A4C7EE] mt-0.5">
                  {isMakkiyahFlowActive ? 'Panel bergerak ke atas pelan · Sentuh untuk menjeda' : 'Tampilan daftar statis'}
                </p>
              </div>
              <span className="font-arabic-standard text-xl text-[#F0D39A] shrink-0">المدني</span>
            </div>

            {isMakkiyahFlowActive ? (
              <div className={`surah-vertical-col h-[340px] sm:h-[370px] rounded-xl bg-[#0C223A]/60 border border-[#78A6D8]/25 px-3 py-2 ${makkiyahPauseClass}`}>
                <div className="surah-vertical-track" style={{ animationDuration: '52s' }}>
                  <div className="flex flex-col gap-3 pb-3">
                    {MADANIYAH_CHARACTERISTICS.map((item) => (
                      <div
                        key={`mad-char-${item.code}`}
                        className="p-4 rounded-xl bg-[#102B47] border border-[#78A6D8]/35 space-y-1 shrink-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#F5DFB3]">{item.title}</span>
                          <span className="font-mono-data tabular-nums text-[#B8D7F7]">{item.code}</span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#DCEAF7] leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                  <div aria-hidden="true" className="surah-vertical-clone flex flex-col gap-3 pb-3">
                    {MADANIYAH_CHARACTERISTICS.map((item) => (
                      <div
                        key={`mad-char-clone-${item.code}`}
                        className="p-4 rounded-xl bg-[#102B47] border border-[#78A6D8]/35 space-y-1 shrink-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#F5DFB3]">{item.title}</span>
                          <span className="font-mono-data tabular-nums text-[#B8D7F7]">{item.code}</span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#DCEAF7] leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {MADANIYAH_CHARACTERISTICS.map((item) => (
                  <div
                    key={`mad-static-${item.code}`}
                    className="p-3.5 rounded-xl bg-[#102B47] border border-[#78A6D8]/35 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F5DFB3]">{item.title}</span>
                      <span className="font-mono-data tabular-nums text-[#B8D7F7]">{item.code}</span>
                    </div>
                    <p className="text-xs text-[#DCEAF7] leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Pengecualian & Perbedaan Pendapat Ulama — Moving Upward Slowly & Elegantly */}
        <section className="bg-[#4B2C20] dark:bg-[#3A2118] border border-[#DFB76E]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                Ayat &amp; Surah dengan Pengecualian (Istitsna&apos;) serta Perbedaan Pendapat Ulama
              </h2>
              <p className="text-xs text-[#EEDFD6] mt-1">
                Klasifikasi sebuah surah tidak selalu berarti 100% ayat di dalamnya turun pada fase yang sama. Literatur klasik mencatat ayat-ayat pengecualian secara cermat.
              </p>
            </div>
            <span className="text-[11px] font-mono-data text-[#F5DFB3] shrink-0">
              {isMakkiyahFlowActive ? 'Mengalir ke Atas Pelan ↑' : 'Daftar Statis'}
            </span>
          </div>

          {isMakkiyahFlowActive ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[exceptionColLeft, exceptionColRight].map((colItems, cIdx) => (
                <div
                  key={`exc-col-${cIdx}`}
                  className={`surah-vertical-col h-[270px] sm:h-[290px] rounded-xl bg-[#341D14]/60 border border-[#DFB76E]/25 px-3 py-2 ${makkiyahPauseClass}`}
                >
                  <div
                    className="surah-vertical-track"
                    style={{ animationDuration: `${42 + cIdx * 6}s` }}
                  >
                    <div className="flex flex-col gap-3 pb-3">
                      {colItems.map((ex, i) => (
                        <div
                          key={`exc-${cIdx}-${i}-${ex.surah}`}
                          className="p-4 rounded-xl bg-[#341D14]/95 border border-[#DFB76E]/35 space-y-1.5 shrink-0"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">{ex.surah}</span>
                            <span className="text-[#F5DFB3] font-medium shrink-0">{ex.classification}</span>
                          </div>
                          <p className="text-xs text-[#EEDFD6] leading-relaxed">{ex.exception}</p>
                          <p className="text-[11px] font-mono-data text-[#DFC4B5]">Sumber: {ex.source}</p>
                        </div>
                      ))}
                    </div>
                    <div aria-hidden="true" className="surah-vertical-clone flex flex-col gap-3 pb-3">
                      {colItems.map((ex, i) => (
                        <div
                          key={`exc-clone-${cIdx}-${i}-${ex.surah}`}
                          className="p-4 rounded-xl bg-[#341D14]/95 border border-[#DFB76E]/35 space-y-1.5 shrink-0"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">{ex.surah}</span>
                            <span className="text-[#F5DFB3] font-medium shrink-0">{ex.classification}</span>
                          </div>
                          <p className="text-xs text-[#EEDFD6] leading-relaxed">{ex.exception}</p>
                          <p className="text-[11px] font-mono-data text-[#DFC4B5]">Sumber: {ex.source}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {MAKKIYAH_MADANIYAH_EXCEPTIONS.map((ex) => (
                <div
                  key={ex.surah}
                  className="p-4 rounded-xl bg-[#341D14]/90 border border-[#DFB76E]/30 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{ex.surah}</span>
                    <span className="text-[#F5DFB3] font-medium">{ex.classification}</span>
                  </div>
                  <p className="text-xs text-[#EEDFD6] leading-relaxed">{ex.exception}</p>
                  <p className="text-[11px] font-mono-data text-[#DFC4B5]">Sumber: {ex.source}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Complete Split Index — Moving Upward Slowly & Elegantly */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0F464B] dark:bg-[#0B393E] border border-[#6BC0C5]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#6BC0C5]/30 pb-3">
              <h3 className="font-display text-xl font-semibold text-white">
                Daftar Surah Makkiyah ({makkiyahList.length})
              </h3>
              <span className="text-[11px] font-mono-data text-[#B5ECEF]">
                {isMakkiyahFlowActive ? 'Mengalir ke Atas ↑' : 'Statis'}
              </span>
            </div>

            {isMakkiyahFlowActive && makkiyahList.length > 0 ? (
              <div className={`surah-vertical-col h-[420px] sm:h-[460px] rounded-xl bg-[#092C30]/65 border border-[#6BC0C5]/25 px-3 py-2 ${makkiyahPauseClass}`}>
                <div className="surah-vertical-track" style={{ animationDuration: '140s' }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2.5">
                    {makkiyahList.map((s) => renderMakkiyahSurahCard(s, false))}
                  </div>
                  <div aria-hidden="true" className="surah-vertical-clone grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2.5">
                    {makkiyahList.map((s) => renderMakkiyahSurahCard(s, true))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {makkiyahList.map((s) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                    className="px-2.5 py-1 rounded-lg bg-[#063D30] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 text-xs font-medium transition-colors cursor-pointer"
                  >
                    {s.number}. {s.nameLatin}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#252B54] dark:bg-[#1C2142] border border-[#9298DC]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#9298DC]/30 pb-3">
              <h3 className="font-display text-xl font-semibold text-white">
                Daftar Surah Madaniyah ({madaniyahList.length})
              </h3>
              <span className="text-[11px] font-mono-data text-[#CFD3FA]">
                {isMakkiyahFlowActive ? 'Mengalir ke Atas ↑' : 'Statis'}
              </span>
            </div>

            {isMakkiyahFlowActive && madaniyahList.length > 0 ? (
              <div className={`surah-vertical-col h-[420px] sm:h-[460px] rounded-xl bg-[#171B38]/65 border border-[#9298DC]/25 px-3 py-2 ${makkiyahPauseClass}`}>
                <div className="surah-vertical-track" style={{ animationDuration: '84s' }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2.5">
                    {madaniyahList.map((s) => renderMadaniyahSurahCard(s, false))}
                  </div>
                  <div aria-hidden="true" className="surah-vertical-clone grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2.5">
                    {madaniyahList.map((s) => renderMadaniyahSurahCard(s, true))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {madaniyahList.map((s) => (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                    className="px-2.5 py-1 rounded-lg bg-[#5A3E1B] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#E0BE7F]/45 text-xs font-medium transition-colors cursor-pointer"
                  >
                    {s.number}. {s.nameLatin}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  // History of Revelation View (BAGIAN 5)

  const historyStageTones = [
    {
      card: 'bg-[#063D30] dark:bg-[#042E24] border-[#72C2A8]/45 hover:border-[#C7A56B]',
      phase: 'text-[#F5DFB3]',
      year: 'text-[#B8DFD2]',
      summary: 'text-[#CFE0D9]',
    },
    {
      card: 'bg-[#143658] dark:bg-[#102B47] border-[#78A6D8]/45 hover:border-[#C7A56B]',
      phase: 'text-[#B8D7F7]',
      year: 'text-[#D3E5F8]',
      summary: 'text-[#CCE0F5]',
    },
    {
      card: 'bg-[#5A3E1B] dark:bg-[#493215] border-[#E0BE7F]/45 hover:border-[#F5DFB3]',
      phase: 'text-[#F5DFB3]',
      year: 'text-[#F0D9AA]',
      summary: 'text-[#EFE1C6]',
    },
    {
      card: 'bg-[#0F464B] dark:bg-[#0B373B] border-[#6CC2C7]/45 hover:border-[#C7A56B]',
      phase: 'text-[#B5ECEF]',
      year: 'text-[#BCECEE]',
      summary: 'text-[#C8EBED]',
    },
    {
      card: 'bg-[#54212D] dark:bg-[#431923] border-[#D994A2]/45 hover:border-[#F5DFB3]',
      phase: 'text-[#F6C8D1]',
      year: 'text-[#F3CFD6]',
      summary: 'text-[#F2D9DF]',
    },
    {
      card: 'bg-[#252B54] dark:bg-[#1C2142] border-[#969CE0]/45 hover:border-[#C7A56B]',
      phase: 'text-[#CFD3FA]',
      year: 'text-[#D6DAFA]',
      summary: 'text-[#D6DAFA]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Hero with Hira Horizon Image */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-gradient-to-br from-[#063D30] via-[#0A4A3B] to-[#143658] text-[#F8F5EC] rounded-2xl p-8 border border-[#C7A56B]/45 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#E5C384]">
              Tarikh Nuzulul Qur&apos;an &amp; Kodifikasi Mushaf
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-2">
              Sejarah Turunnya Al-Qur&apos;an (23 Tahun Pewahyuan hingga Mushaf Utsmani)
            </h1>
            <p className="text-sm text-[#E5DEC9] leading-relaxed mt-3">
              Telusuri linimasa historis dari kondisi masyarakat Makkah pra-Islam, Gua Hira (QS. Al-&apos;Alaq
              1–5), masa jeda wahyu, dakwah Makkah, hijrah ke Habasyah &amp; Madinah, hingga pengumpulan
              mushaf masa Abu Bakar dan kodifikasi resmi masa Utsman bin Affan.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-6">
            {['all', 'Pra-Kenabian', 'Periode Makkah', 'Periode Madinah', 'Kodifikasi Mushaf'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPhaseFilter(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  phaseFilter === p
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                    : 'bg-[#022C22]/85 border border-[#C7A56B]/30 text-[#E4DFD3] hover:text-white'
                }`}
              >
                {p === 'all' ? 'Seluruh Era (16 Tahap)' : p}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 panel-image-frame bg-[#022C22] rounded-2xl overflow-hidden border border-[#C7A56B]/30 relative min-h-[240px]">
          <img
            src="/src/assets/images/hira_revelation_horizon_1796714799463.jpg"
            alt="Panorama pegunungan Makkah saat fajar menyingsing menuju Jabal An-Nur"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover panel-image-glide"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/85 via-transparent to-transparent flex flex-col justify-end p-5">
            <span className="text-xs text-[#C7A56B] uppercase tracking-wider">Makkah Al-Mukarramah</span>
            <p className="text-sm text-white font-medium mt-0.5">
              Permulaan Wahyu di Gua Hira, Jabal An-Nur · Ramadhan ±610 M
            </p>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="py-12 text-center space-y-4" role="status" aria-live="polite">
          <div className="w-9 h-9 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#4A5D55] dark:text-[#B5C4BD]">Memuat linimasa sejarah pewahyuan dari PostgreSQL...</p>
        </div>
      ) : historyError ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4 max-w-lg mx-auto">
          <p className="text-sm text-red-700 dark:text-red-300">{historyError}</p>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-semibold cursor-pointer"
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Panel Voice · Narasi Suara Sejarah Pewahyuan */}
          {activeStage && (
            <section
              aria-label="Panel Narasi Suara Sejarah Pewahyuan"
              className="rounded-2xl bg-gradient-to-r from-[#063D30] via-[#0B4D3D] to-[#143658] border border-[#C7A56B]/55 text-[#F8F5EC] p-5 sm:p-6 space-y-4 shadow-sm"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#C7A56B] text-[#022C22] flex items-center justify-center shrink-0">
                    {voiceStatus === 'playing' ? (
                      <Volume2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Headphones className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-data tabular-nums text-[#E5C384]">
                      <span>Panel Voice · Narasi Suara Sejarah</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Tahap {String(activeStage.orderIndex).padStart(2, '0')} / {String(stages.length).padStart(2, '0')}
                      </span>
                      {voiceStatus !== 'idle' && voiceChunks.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#9EF0D1]">
                            {voiceStatus === 'playing' ? 'Sedang Membacakan' : 'Dijeda'} ({voiceChunkIdx + 1}/{voiceChunks.length})
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-white truncate">
                      {activeStage.title}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePlayPause(activeStage)}
                    disabled={!isVoiceSupported}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] disabled:opacity-50 text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {voiceStatus === 'playing' && voiceStageOrder === activeStage.orderIndex ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Jeda Voice</span>
                      </>
                    ) : voiceStatus === 'paused' && voiceStageOrder === activeStage.orderIndex ? (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lanjutkan Voice</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Putar Narasi Voice</span>
                      </>
                    )}
                  </button>

                  {voiceStatus !== 'idle' && (
                    <button
                      type="button"
                      onClick={stopVoice}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#032A21] hover:bg-[#54212D] border border-[#C7A56B]/45 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Square className="w-3 h-3" aria-hidden="true" />
                      <span>Hentikan</span>
                    </button>
                  )}

                  <div className="inline-flex items-center rounded-lg bg-[#022C22]/85 border border-[#C7A56B]/35 p-0.5">
                    {[0.85, 1, 1.15].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setVoiceRate(r);
                          voiceRateRef.current = r;
                          if (voiceStatus === 'playing' && voiceStageOrder === activeStage.orderIndex) {
                            speakStage(activeStage, voiceChunkIdx, r);
                          }
                        }}
                        className={`px-2 py-1 rounded-md text-[11px] font-mono-data tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          voiceRate === r
                            ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                            : 'text-[#DCEAE4] hover:text-white'
                        }`}
                      >
                        {r === 1 ? '1.0×' : `${r}×`}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoAdvanceVoice((v) => !v)}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      autoAdvanceVoice
                        ? 'bg-[#0F464B] border-[#6CC2C7]/60 text-[#E6F7F8]'
                        : 'bg-[#022C22]/85 border-[#C7A56B]/30 text-[#B8DFD2]'
                    }`}
                  >
                    {autoAdvanceVoice ? 'Auto-Lanjut Tahap: Aktif' : 'Satu Tahap Saja'}
                  </button>
                </div>
              </div>

              {/* Caption & Progress Bar */}
              <div className="rounded-xl bg-[#02231B]/75 border border-[#C7A56B]/25 px-4 py-3 space-y-2">
                <div className="flex items-start justify-between gap-3 text-xs">
                  <p className="text-[#EAE5D7] leading-relaxed">
                    <strong className="text-[#F5DFB3] mr-1.5">
                      {voiceStatus !== 'idle' && voiceChunks[voiceChunkIdx]
                        ? `${voiceChunks[voiceChunkIdx].section}:`
                        : 'Siap Dibacakan:'}
                    </strong>
                    {voiceStatus !== 'idle' && voiceChunks[voiceChunkIdx]
                      ? voiceChunks[voiceChunkIdx].text
                      : activeStage.summary}
                  </p>
                  {voiceStatus !== 'idle' && voiceChunks.length > 0 && (
                    <span className="font-mono-data tabular-nums text-[11px] text-[#E5C384] whitespace-nowrap shrink-0">
                      {Math.round(((voiceChunkIdx + 1) / voiceChunks.length) * 100)}%
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#063D30] overflow-hidden">
                  <div
                    className="h-full bg-[#C7A56B] transition-all duration-300"
                    style={{
                      width:
                        voiceStatus !== 'idle' && voiceChunks.length > 0
                          ? `${Math.round(((voiceChunkIdx + 1) / voiceChunks.length) * 100)}%`
                          : '0%',
                    }}
                  />
                </div>
                {voiceError && <p className="text-xs text-[#F6C8D1]">{voiceError}</p>}
              </div>
            </section>
          )}

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Interactive Chronology Rail (Mengalir ke Atas Pelan & Elegan) */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                <span className="font-mono-data tabular-nums">
                  {filteredStages.length} Tahap
                  {timelineMode === 'flow'
                    ? isFlowPaused
                      ? ' · Aliran Dijeda'
                      : ' · Mengalir ke Atas Pelan ↑'
                    : ' · Daftar Statis'}
                </span>
                <div className="flex items-center gap-1.5">
                  {timelineMode === 'flow' && (
                    <button
                      type="button"
                      onClick={() => setIsFlowPaused((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-[#063D30] dark:text-[#E5C384] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isFlowPaused ? (
                        <>
                          <Play className="w-3 h-3" aria-hidden="true" />
                          <span>Alirkan</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3 h-3" aria-hidden="true" />
                          <span>Jeda Aliran</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTimelineMode((m) => (m === 'flow' ? 'static' : 'flow'))}
                    className="px-2.5 py-1 rounded-md bg-[#063D30] text-[#F8F5EC] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {timelineMode === 'flow' ? 'Daftar Statis' : 'Mengalir ke Atas'}
                  </button>
                </div>
              </div>

              {timelineMode === 'flow' && flowUnitStages.length > 0 ? (
                <div
                  className={`surah-vertical-col h-[560px] sm:h-[640px] rounded-2xl border border-[#D8D0C0]/80 dark:border-[#124538] bg-[#F3EEE3]/65 dark:bg-[#022119]/65 px-3 py-2 ${
                    isHistoryPopupOpen || isFlowPaused ? 'surah-vertical-paused' : ''
                  }`}
                >
                  <div
                    className="surah-vertical-track"
                    style={{ animationDuration: `${flowDurationSec}s` }}
                  >
                    <div className="flex flex-col gap-3 pb-3">
                      {flowUnitStages.map((stage, idx) => {
                        const isSelected = activeStage?.orderIndex === stage.orderIndex;
                        const tone = historyStageTones[idx % historyStageTones.length];
                        return (
                          <button
                            key={`flow-${idx}-${stage.id}`}
                            type="button"
                            onClick={() => selectStage(stage.orderIndex, true)}
                            className={`w-full text-left p-4 rounded-xl border transition-all duration-300 shrink-0 cursor-pointer ${
                              isSelected
                                ? 'bg-[#C7A56B] dark:bg-[#DFB76E] text-[#022C22] border-[#022C22] dark:border-white shadow-md'
                                : `${tone.card} text-[#F8F5EC]`
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className={`font-semibold ${isSelected ? 'text-[#022C22]' : tone.phase}`}>
                                {String(stage.orderIndex).padStart(2, '0')}. {stage.periodPhase}
                              </span>
                              <span className={`font-mono-data tabular-nums ${isSelected ? 'text-[#143D32]' : tone.year}`}>
                                {stage.yearLabel}
                              </span>
                            </div>
                            <h3 className={`font-display text-lg font-semibold mt-1 ${isSelected ? 'text-[#022C22]' : 'text-white'}`}>
                              {stage.title}
                            </h3>
                            <p className={`text-xs mt-1 line-clamp-2 ${isSelected ? 'text-[#143D32]' : tone.summary}`}>
                              {stage.summary}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                    <div aria-hidden="true" className="surah-vertical-clone flex flex-col gap-3 pb-3">
                      {flowUnitStages.map((stage, idx) => {
                        const isSelected = activeStage?.orderIndex === stage.orderIndex;
                        const tone = historyStageTones[idx % historyStageTones.length];
                        return (
                          <button
                            key={`flow-clone-${idx}-${stage.id}`}
                            type="button"
                            tabIndex={-1}
                            onClick={() => selectStage(stage.orderIndex, true)}
                            className={`w-full text-left p-4 rounded-xl border transition-all duration-300 shrink-0 cursor-pointer ${
                              isSelected
                                ? 'bg-[#C7A56B] dark:bg-[#DFB76E] text-[#022C22] border-[#022C22] dark:border-white shadow-md'
                                : `${tone.card} text-[#F8F5EC]`
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className={`font-semibold ${isSelected ? 'text-[#022C22]' : tone.phase}`}>
                                {String(stage.orderIndex).padStart(2, '0')}. {stage.periodPhase}
                              </span>
                              <span className={`font-mono-data tabular-nums ${isSelected ? 'text-[#143D32]' : tone.year}`}>
                                {stage.yearLabel}
                              </span>
                            </div>
                            <h3 className={`font-display text-lg font-semibold mt-1 ${isSelected ? 'text-[#022C22]' : 'text-white'}`}>
                              {stage.title}
                            </h3>
                            <p className={`text-xs mt-1 line-clamp-2 ${isSelected ? 'text-[#143D32]' : tone.summary}`}>
                              {stage.summary}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
                  {filteredStages.map((stage, idx) => {
                    const isSelected = activeStage?.orderIndex === stage.orderIndex;
                    const tone = historyStageTones[idx % historyStageTones.length];
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => selectStage(stage.orderIndex, true)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#C7A56B] dark:bg-[#DFB76E] text-[#022C22] border-[#022C22] dark:border-white shadow-md'
                            : `${tone.card} text-[#F8F5EC]`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-semibold ${isSelected ? 'text-[#022C22]' : tone.phase}`}>
                            {String(stage.orderIndex).padStart(2, '0')}. {stage.periodPhase}
                          </span>
                          <span className={`font-mono-data tabular-nums ${isSelected ? 'text-[#143D32]' : tone.year}`}>
                            {stage.yearLabel}
                          </span>
                        </div>
                        <h3 className={`font-display text-lg font-semibold mt-1 ${isSelected ? 'text-[#022C22]' : 'text-white'}`}>
                          {stage.title}
                        </h3>
                        <p className={`text-xs mt-1 line-clamp-2 ${isSelected ? 'text-[#143D32]' : tone.summary}`}>
                          {stage.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

          {/* Active Historical Stage Monograph */}
          {activeStage && (
            <div
              onClick={() => setIsHistoryPopupOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsHistoryPopupOpen(true);
                }
              }}
              className="lg:col-span-7 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 hover:border-[#F5DFB3] text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-6 transition-colors cursor-pointer"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#C7A56B]/30 pb-4">
                <div>
                  <span className="text-xs font-mono-data tabular-nums text-[#F5DFB3]">
                    Tahap {activeStage.orderIndex} · {activeStage.periodPhase} · {activeStage.yearLabel}
                  </span>
                  <h2 className="font-display text-3xl font-semibold text-white mt-1">
                    {activeStage.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {activeStage.arabicTitle && (
                    <span className="font-arabic-standard text-xl text-[#E5C384]">
                      {activeStage.arabicTitle}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsHistoryPopupOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka Pop-Up Rincian</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#032A21]/80 border border-[#72C2A8]/30">
                <p className="text-sm sm:text-base text-[#F2EEE4] leading-relaxed">
                  {activeStage.historicalDetails}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#143658]/90 border border-[#78A6D8]/40 text-[#DCEAF7]">
                  <span className="text-xs font-semibold text-[#F5DFB3]">
                    Tokoh Kunci
                  </span>
                  <ul className="mt-1.5 space-y-1 text-xs">
                    {activeStage.keyFigures.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#5A3E1B]/90 border border-[#E0BE7F]/40 text-[#EFE1C6]">
                  <span className="text-xs font-semibold text-[#F5DFB3]">
                    Lokasi Historis &amp; Sumber Primer
                  </span>
                  <p className="text-xs mt-1.5 text-white">
                    {activeStage.location || '—'}
                  </p>
                  <p className="text-[11px] font-mono-data text-[#F0D9AA] mt-2">
                    Sumber: {activeStage.primarySources.join(' · ')}
                  </p>
                </div>
              </div>

              {activeStage.keyVerses.length > 0 && (
                <div className="pt-4 border-t border-[#C7A56B]/30">
                  <span className="text-xs font-semibold text-[#F5DFB3]">
                    Ayat Terkait dalam Fase Ini (Klik untuk Bedah Ayat):
                  </span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {activeStage.keyVerses.map((vk) => (
                      <button
                        key={vk}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate('verse', { verseKey: vk });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-mono-data font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        QS. {vk} →
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          </section>
        </div>
      )}

      {/* Full-Page Foreground Pop-Up Detail & Rincian Sejarah Pewahyuan */}
      {isHistoryPopupOpen && activeStage && (
        <div
          className="fixed inset-0 z-50 w-full h-full bg-[#FBF9F5] dark:bg-[#03261E] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-popup-title"
        >
          <div className="surah-popup-enter w-full h-full flex flex-col overflow-hidden bg-[#FBF9F5] dark:bg-[#03261E]">
            {/* Full-Width Pop-Up Header */}
            <div className="bg-[#063D30] dark:bg-[#042E24] text-[#F8F5EC] border-b border-[#C7A56B]/45 px-6 lg:px-10 py-5 shrink-0">
              <div className="max-w-[1360px] w-full mx-auto flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-data tabular-nums text-[#E5C384]">
                    <span>
                      Tahap {String(activeStage.orderIndex).padStart(2, '0')} / {String(stages.length).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeStage.periodPhase}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeStage.yearLabel}</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                    <h2
                      id="history-popup-title"
                      className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold text-white"
                    >
                      {activeStage.title}
                    </h2>
                    {activeStage.arabicTitle && (
                      <span className="font-arabic-standard text-2xl sm:text-3xl text-[#E5C384]">
                        {activeStage.arabicTitle}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePlayPause(activeStage)}
                    disabled={!isVoiceSupported}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] disabled:opacity-50 text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {voiceStatus === 'playing' && voiceStageOrder === activeStage.orderIndex ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Jeda Voice</span>
                      </>
                    ) : voiceStatus === 'paused' && voiceStageOrder === activeStage.orderIndex ? (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lanjutkan Voice</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Putar Voice</span>
                      </>
                    )}
                  </button>
                  {voiceStatus !== 'idle' && (
                    <button
                      type="button"
                      onClick={stopVoice}
                      aria-label="Hentikan narasi suara"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#042820] hover:bg-[#54212D] border border-[#C7A56B]/50 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Square className="w-3 h-3" aria-hidden="true" />
                      <span>Stop</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsHistoryPopupOpen(false)}
                    aria-label="Tutup jendela rincian sejarah wahyu"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#042820] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/50 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Tutup</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Full-Page Scrollable Body */}
            <div ref={popupBodyRef} className="flex-1 overflow-y-auto px-6 lg:px-10 py-7">
              <div className="max-w-[1360px] w-full mx-auto space-y-6">
                {/* Ringkasan Inti */}
                <div className="rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7A6438] dark:text-[#E5C384]">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Ringkasan Fase</span>
                  </div>
                  <p className="text-base sm:text-lg text-[#14241E] dark:text-[#F2EEE4] leading-relaxed">
                    {activeStage.summary}
                  </p>
                </div>

                {/* Penjelasan & Rincian Historis */}
                <div className="rounded-2xl bg-[#063D30] dark:bg-[#042E24] border border-[#72C2A8]/40 text-[#F8F5EC] p-6 sm:p-8 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F5DFB3]">
                    <ScrollText className="w-4 h-4" aria-hidden="true" />
                    <span>Detail &amp; Rincian Historis</span>
                  </div>
                  <p className="text-base sm:text-lg text-[#F2EEE4] leading-relaxed">
                    {activeStage.historicalDetails}
                  </p>
                </div>

                {/* Tokoh Kunci & Lokasi + Sumber Primer */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-6 rounded-xl bg-[#143658] border border-[#78A6D8]/45 text-[#DCEAF7] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F5DFB3]">
                      <Users className="w-4 h-4" aria-hidden="true" />
                      <span>Tokoh Kunci dalam Fase</span>
                    </div>
                    {activeStage.keyFigures.length > 0 ? (
                      <ul className="space-y-2 text-sm sm:text-base text-[#EEF6FD]">
                        {activeStage.keyFigures.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <span className="text-[#F5DFB3]" aria-hidden="true">•</span>
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#DCEAF7]">—</p>
                    )}
                  </div>

                  <div className="p-6 rounded-xl bg-[#5A3E1B] border border-[#E0BE7F]/45 text-[#EFE1C6] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F5DFB3]">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                      <span>Lokasi Historis &amp; Sumber Primer</span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs uppercase tracking-wider text-[#F0D9AA]">Lokasi</p>
                      <p className="text-sm sm:text-base font-medium text-white">
                        {activeStage.location || '—'}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#E0BE7F]/25 space-y-2">
                      <p className="text-xs uppercase tracking-wider text-[#F0D9AA]">Rujukan Klasik</p>
                      {activeStage.primarySources.length > 0 ? (
                        <ul className="space-y-1.5 text-xs sm:text-sm font-mono-data text-[#F8EED8]">
                          {activeStage.primarySources.map((src) => (
                            <li key={src} className="flex items-start gap-2">
                              <span className="text-[#F5DFB3]" aria-hidden="true">•</span>
                              <span>{src}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs font-mono-data text-[#F0D9AA]">—</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ayat Terkait */}
                {activeStage.keyVerses.length > 0 && (
                  <div className="rounded-xl bg-[#F2EDE1] dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] p-6 space-y-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6438] dark:text-[#F5DFB3]">
                      Ayat Terkait dalam Fase Ini (Klik untuk Bedah Ayat)
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {activeStage.keyVerses.map((vk) => (
                        <button
                          key={vk}
                          type="button"
                          onClick={() => {
                            setIsHistoryPopupOpen(false);
                            onNavigate('verse', { verseKey: vk });
                          }}
                          className="px-4 py-2 rounded-lg bg-[#063D30] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/50 text-xs sm:text-sm font-mono-data font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          QS. {vk} →
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Navigasi Cepat Seluruh Tahap Linimasa */}
                {filteredStages.length > 1 && (
                  <div className="rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] p-5 space-y-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6438] dark:text-[#E5C384]">
                      Daftar Tahap Pewahyuan ({filteredStages.length} Tahap)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {filteredStages.map((st) => {
                        const current = st.orderIndex === activeStage.orderIndex;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => selectStage(st.orderIndex)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                              current
                                ? 'bg-[#C7A56B] text-[#022C22] border-[#022C22] font-semibold'
                                : 'bg-[#F8F5EC] dark:bg-[#032A21] text-[#063D30] dark:text-[#DCEAE4] border-[#D8D0C0] dark:border-[#124538] hover:border-[#C7A56B]'
                            }`}
                          >
                            <span className="font-mono-data tabular-nums">
                              {String(st.orderIndex).padStart(2, '0')}.
                            </span>{' '}
                            {st.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Full-Width Pop-Up Footer Navigation */}
            <div className="border-t border-[#D8D0C0] dark:border-[#124538] bg-[#F2EDE1] dark:bg-[#022019] px-6 lg:px-10 py-4 shrink-0">
              <div className="max-w-[1360px] w-full mx-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!prevStage}
                    onClick={() => prevStage && selectStage(prevStage.orderIndex)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#F8F5EC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="max-w-[240px] truncate">
                      {prevStage
                        ? `Tahap ${String(prevStage.orderIndex).padStart(2, '0')}: ${prevStage.title}`
                        : 'Awal Linimasa'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextStage}
                    onClick={() => nextStage && selectStage(nextStage.orderIndex)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#F8F5EC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                  >
                    <span className="max-w-[240px] truncate">
                      {nextStage
                        ? `Tahap ${String(nextStage.orderIndex).padStart(2, '0')}: ${nextStage.title}`
                        : 'Akhir Linimasa'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryPopupOpen(false)}
                  className="px-5 py-2 rounded-lg bg-[#063D30] hover:bg-[#0A4F3E] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Tutup Halaman Detail
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
