import React, { useEffect, useState } from 'react';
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

interface VerseDissectionProps {
  verseKey: string;
  surahs: SurahSummary[];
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

const QARI_OPTIONS = [
  { id: 'Alafasy_128kbps', name: 'Syaikh Mishary Rashid Alafasy' },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'Syaikh Abdurrahman As-Sudais' },
  { id: 'Husary_128kbps', name: 'Syaikh Mahmoud Khalil Al-Hussary' },
];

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
  const [scriptType, setScriptType] = useState<'uthmani' | 'simple'>('uthmani');
  const [selectedQari, setSelectedQari] = useState(QARI_OPTIONS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioRef, setAudioRef] = useState<HTMLAudioElement | null>(null);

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

  useEffect(() => {
    const [sStr, aStr] = verseKey.split(':');
    setJumpSurah(Number(sStr) || 1);
    setJumpAyah(Number(aStr) || 1);
    setSelectedWordPos(null);

    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/verses/${encodeURIComponent(verseKey)}`)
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
        if (firebaseUser) {
          recordProgress('verse', verseKey).catch(() => {});
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (audioRef) audioRef.pause();
    };
  }, [verseKey]);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const targetSurah = surahs.find((s) => s.number === jumpSurah);
    const maxAyah = targetSurah?.verseCount ?? 286;
    const clampedAyah = Math.max(1, Math.min(jumpAyah, maxAyah));
    onNavigate('verse', { verseKey: `${jumpSurah}:${clampedAyah}` });
  };

  const handlePlayVerseAudio = () => {
    if (!data) return;
    if (audioRef) audioRef.pause();
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    const sPad = String(data.verse.surahId).padStart(3, '0');
    const aPad = String(data.verse.verseNumber).padStart(3, '0');
    const url = `https://everyayah.com/data/${selectedQari}/${sPad}${aPad}.mp3`;
    const audio = new Audio(url);
    audio.onended = () => setIsPlaying(false);
    audio.play().catch(() => setIsPlaying(false));
    setAudioRef(audio);
    setIsPlaying(true);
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
      <div className="space-y-6 animate-pulse">
        <div className="h-16 rounded-xl bg-[#EAE4D7] dark:bg-[#042820]" />
        <div className="h-56 rounded-2xl bg-[#EAE4D7] dark:bg-[#042820]" />
        <div className="h-96 rounded-2xl bg-[#EAE4D7] dark:bg-[#042820]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4">
        <p className="text-sm text-red-700 dark:text-red-300">{error || 'Ayat tidak ditemukan.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('verse', { verseKey: '1:1' })}
          className="px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-medium cursor-pointer"
        >
          Buka QS. Al-Fatihah 1:1
        </button>
      </div>
    );
  }

  const { verse, surah, navigation, words, tafsirs, asbab, relatedLinks, curatedAnalysis } = data;
  const isBookmarked = bookmarks.some((b) => b.verseKey === verse.verseKey);
  const verseNotes = notes.filter((n) => n.verseKey === verse.verseKey);
  const selectedWord = words.find((w) => w.position === selectedWordPos) || words[0] || null;
  const detectedWaqaf = WAQAF_MARKS.filter((m) => verse.textUthmani.includes(m.symbol));

  return (
    <div className="space-y-8">
      {/* Top Toolbar: Mode Switcher (Learn vs Scholar) + Quick Verse Jumper */}
      <div className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-xl p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('surah-detail', { surahId: surah.number })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#063D30] dark:text-[#C7A56B] hover:underline cursor-pointer"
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
              className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white"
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
              className="w-16 px-2.5 py-1.5 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-xs font-mono-data text-[#14241E] dark:text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#063D30] text-white text-xs font-medium hover:bg-[#0A5745] cursor-pointer"
            >
              Buka
            </button>
          </form>
        </div>

        {/* Learn Mode vs Scholar Mode Toggle (BAGIAN 14) */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F2EDE1] dark:bg-[#022C22] rounded-lg">
            <button
              type="button"
              onClick={() => setStudyMode('learn')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                studyMode === 'learn'
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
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
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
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
                className="px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-mono-data hover:border-[#C7A56B] cursor-pointer"
              >
                ← {navigation.prevKey}
              </button>
            )}
            {navigation.nextKey && (
              <button
                type="button"
                onClick={() => onNavigate('verse', { verseKey: navigation.nextKey! })}
                className="px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-mono-data hover:border-[#C7A56B] cursor-pointer"
              >
                {navigation.nextKey} →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* A. TEKS AL-QUR'AN & B. INFORMASI AYAT */}
      <section className="bg-[#063D30] text-[#F8F5EC] rounded-2xl p-6 lg:p-9 border border-[#C7A56B]/35 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#C7A56B]/25 pb-4">
          <div className="flex items-center gap-3">
            <AyahRosette number={verse.verseNumber} className="text-[#C7A56B]" />
            <div>
              <h1 className="font-display text-2xl lg:text-3xl font-semibold text-white">
                QS. {surah.nameLatin} ({verse.verseKey})
              </h1>
              <p className="text-xs text-[#DFD8CA]">
                Juz {verse.juzNumber} · Hizb {verse.hizbNumber} · Rubu&apos; {verse.rubuNumber} ·
                Ruku&apos; {verse.rukuNumber} · Manzil {verse.manzilNumber} · Hal. {verse.pageMadinah}{' '}
                (Mushaf Madinah) · {verse.revelationType}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="flex items-center gap-1 p-1 bg-[#022C22] rounded-lg">
              <button
                type="button"
                onClick={() => setScriptType('uthmani')}
                className={`px-2.5 py-1 text-xs rounded-md cursor-pointer ${
                  scriptType === 'uthmani' ? 'bg-[#C7A56B] text-[#022C22] font-semibold' : 'text-[#DFD8CA]'
                }`}
              >
                Utsmani
              </button>
              <button
                type="button"
                onClick={() => setScriptType('simple')}
                className={`px-2.5 py-1 text-xs rounded-md cursor-pointer ${
                  scriptType === 'simple' ? 'bg-[#C7A56B] text-[#022C22] font-semibold' : 'text-[#DFD8CA]'
                }`}
              >
                Standar
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleBookmark(verse.verseKey, `${surah.nameLatin} ${verse.verseKey}`)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                isBookmarked
                  ? 'bg-[#C7A56B] text-[#022C22] border-[#C7A56B]'
                  : 'border-[#C7A56B]/40 text-white hover:bg-[#022C22]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{isBookmarked ? 'Tersimpan' : 'Bookmark'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportResearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C7A56B]/40 text-xs font-medium text-white hover:bg-[#022C22] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Riset</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C7A56B]/40 text-xs font-medium text-white hover:bg-[#022C22] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>

        {/* Arabic Quranic Script */}
        <div className="py-4 text-right">
          <p className="font-arabic-uthmani text-3xl sm:text-4xl lg:text-[42px] text-white leading-[2.45]">
            {scriptType === 'uthmani' ? verse.textUthmani : verse.textSimple}
          </p>
        </div>

        {/* Translations & Audio Tilawah Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-[#C7A56B]/25">
          <div className="lg:col-span-8 space-y-3">
            <div>
              <span className="text-[11px] uppercase tracking-widest text-[#C7A56B]">
                Terjemahan Resmi Kementerian Agama RI
              </span>
              <p className="text-base text-white leading-relaxed mt-1">{verse.translationId}</p>
            </div>
            {verse.translationEn && (
              <div>
                <span className="text-[11px] uppercase tracking-widest text-[#B8C7C1]">
                  Terjemahan Inggris (Sahih International)
                </span>
                <p className="text-sm text-[#DFD8CA] italic leading-relaxed mt-1">
                  {verse.translationEn}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 bg-[#022C22] rounded-xl p-4 border border-[#C7A56B]/25 space-y-3 no-print">
            <div className="flex items-center justify-between text-xs text-[#C7A56B]">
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
                if (audioRef) audioRef.pause();
                setIsPlaying(false);
              }}
              aria-label="Pilih Qari"
              className="w-full px-3 py-2 rounded-lg bg-[#063D30] border border-[#C7A56B]/30 text-xs text-white"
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
              className="w-full py-2.5 px-4 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#D4B680] transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'Jeda Tilawah' : 'Putar Tilawah Ayat'}</span>
            </button>
            {detectedWaqaf.length > 0 && (
              <div className="pt-2 border-t border-[#C7A56B]/20 text-[11px] text-[#DFD8CA]">
                Tanda Waqaf pada ayat ini:{' '}
                {detectedWaqaf.map((w) => `${w.symbol} (${w.name})`).join(' · ')}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Learn Mode Quick Summary Banner when Learn Mode is Active */}
      {studyMode === 'learn' && (
        <section className="bg-white dark:bg-[#042820] border border-[#C7A56B]/50 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
                Learn Mode · Ringkasan Mudah Dipahami
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-0.5">
                Pesan Utama &amp; Konteks Kehidupan
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setStudyMode('scholar')}
              className="text-xs font-medium text-[#063D30] dark:text-[#C7A56B] underline cursor-pointer"
            >
              Beralih ke Scholar Mode (Analisis Kitab &amp; I&apos;rab Lengkap)
            </button>
          </div>
          <p className="text-sm text-[#23322C] dark:text-[#DCE5E0] leading-relaxed">
            {curatedAnalysis
              ? curatedAnalysis.lessonsAndImplementation.coreMessage
              : tafsirs.find((t) => t.source.slug === 'kemenag-ri')?.coreExplanation.slice(0, 480) ||
                verse.translationId}
          </p>
          {curatedAnalysis && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#EAE4D7] dark:border-[#124538] text-xs">
              <div>
                <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">Hikmah Keimanan</span>
                <p className="text-[#3B4C45] dark:text-[#C5D1CC] mt-1">
                  {curatedAnalysis.lessonsAndImplementation.faithLesson}
                </p>
              </div>
              <div>
                <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">Contoh Keluarga &amp; Kerja</span>
                <p className="text-[#3B4C45] dark:text-[#C5D1CC] mt-1">
                  {curatedAnalysis.lessonsAndImplementation.familyImpl}
                </p>
              </div>
              <div>
                <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">Amalan Praktis</span>
                <p className="text-[#3B4C45] dark:text-[#C5D1CC] mt-1">
                  {curatedAnalysis.lessonsAndImplementation.actionableDeed}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Module Navigation Tabs for Deep Verse Dissection (C - H) */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EAE4D7] dark:bg-[#042820] rounded-xl no-print">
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
                ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                : 'text-[#4A5D55] dark:text-[#A9BBB3] hover:text-[#063D30] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* C. BEDAH KATA PER KATA */}
      {activeSubTab === 'kata' && (
        <section className="space-y-6">
          <div className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6">
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
              Bedah Kata per Kata (Morfologi &amp; Nahwu-Sharaf)
            </h2>
            <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3] mt-1">
              Klik kata Arab untuk memeriksa transliterasi, akar kata, wazan, i&apos;rab, dan putar pengucapan per kata.
            </p>

            {/* Interactive RTL Word Strip */}
            <div className="flex flex-wrap flex-row-reverse gap-3 mt-5">
              {words.map((w) => {
                const isSelected = selectedWord?.position === w.position;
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
                        ? 'bg-[#063D30] text-white border-[#C7A56B]'
                        : 'bg-[#F8F5EC] dark:bg-[#022C22] border-[#D8D0C0] dark:border-[#124538] text-[#14241E] dark:text-white hover:border-[#C7A56B]'
                    }`}
                  >
                    <div className="font-arabic-uthmani text-2xl leading-relaxed">{w.textUthmani}</div>
                    <div className="text-[11px] font-mono-data opacity-80 mt-1">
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
            <div className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAE4D7] dark:border-[#124538] pb-4">
                <div className="flex items-center gap-4">
                  <span className="font-arabic-uthmani text-4xl text-[#063D30] dark:text-[#C7A56B]">
                    {selectedWord.textUthmani}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[#14241E] dark:text-white">
                      Kata ke-{selectedWord.position} · {selectedWord.transliteration || '—'}
                    </div>
                    <div className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                      Status Verifikasi: {selectedWord.verificationStatus} · Teks Imla&apos;i:{' '}
                      {selectedWord.textImlaei}
                    </div>
                  </div>
                </div>
                {selectedWord.audioUrl && (
                  <button
                    type="button"
                    onClick={() => handlePlayWordAudio(selectedWord.audioUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#063D30] text-white text-xs font-medium cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dengar Lafaz Kata</span>
                  </button>
                )}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <dt className="text-[#7A6438] dark:text-[#C7A56B] font-semibold">Arti Kontekstual</dt>
                  <dd className="text-[#14241E] dark:text-white mt-1">
                    {selectedWord.contextualMeaning || selectedWord.translationEn || 'Belum tersedia'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#7A6438] dark:text-[#C7A56B] font-semibold">Akar Kata (Root)</dt>
                  <dd className="text-[#14241E] dark:text-white mt-1 font-arabic-standard text-base">
                    {selectedWord.rootArabic || 'Belum ditautkan (DRAFT)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#7A6438] dark:text-[#C7A56B] font-semibold">Jenis Kata (Isim/Fi&apos;il/Harf)</dt>
                  <dd className="text-[#14241E] dark:text-white mt-1">
                    {selectedWord.posTag || 'Belum terverifikasi'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#7A6438] dark:text-[#C7A56B] font-semibold">Wazan &amp; Bentuk</dt>
                  <dd className="text-[#14241E] dark:text-white mt-1">
                    {selectedWord.wazan || 'Belum terverifikasi'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#7A6438] dark:text-[#C7A56B] font-semibold">Bilangan &amp; Gender Gramatikal</dt>
                  <dd className="text-[#14241E] dark:text-white mt-1">
                    {selectedWord.grammaticalNumber || '—'} / {selectedWord.grammaticalGender || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#7A6438] dark:text-[#C7A56B] font-semibold">Kedudukan I&apos;rab &amp; Fungsi Nahwu</dt>
                  <dd className="text-[#14241E] dark:text-white mt-1">
                    {selectedWord.irabCase || '—'} {selectedWord.nahwuRole ? `— ${selectedWord.nahwuRole}` : ''}
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-[#EAE4D7] dark:border-[#124538] text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
                Referensi Kamus: {selectedWord.dictionaryRef}
              </div>
            </div>
          )}
        </section>
      )}

      {/* D. ANALISIS BAHASA ARAB */}
      {activeSubTab === 'bahasa' && (
        <section className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
              Ilmu Bahasa Arab &amp; Sastra Al-Qur&apos;an
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-1">
              Analisis Nahwu, Sharaf, I&apos;rab, dan Balaghah
            </h2>
          </div>

          {curatedAnalysis ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              {[
                { title: 'Analisis Nahwu (Sintaksis)', content: curatedAnalysis.arabicAnalysis.nahwu },
                { title: 'Analisis Sharaf (Morfologi)', content: curatedAnalysis.arabicAnalysis.sharaf },
                { title: 'Ringkasan I\'rab Ayat', content: curatedAnalysis.arabicAnalysis.irabSummary, arabic: true },
                { title: 'Balaghah & Gaya Bahasa', content: curatedAnalysis.arabicAnalysis.balaghah },
                { title: 'Ilmu Ma\'ani', content: curatedAnalysis.arabicAnalysis.maani },
                { title: 'Ilmu Bayan', content: curatedAnalysis.arabicAnalysis.bayan },
                { title: 'Ilmu Badi\'', content: curatedAnalysis.arabicAnalysis.badi },
                { title: 'Pemilihan Kosakata & Penekanan Makna', content: curatedAnalysis.arabicAnalysis.vocabularyChoice },
              ].map((block) => (
                <div
                  key={block.title}
                  className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]"
                >
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    {block.title}
                  </h3>
                  <p
                    className={`mt-2 leading-relaxed text-[#14241E] dark:text-[#E4DFD3] ${
                      block.arabic ? 'font-arabic-standard text-lg text-right' : 'text-sm'
                    }`}
                  >
                    {block.content}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] space-y-3">
              <div className="text-xs font-mono-data font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                STATUS KURASI: DRAFT — Menunggu Verifikasi Reviewer Bahasa Arab
              </div>
              <p className="text-sm text-[#2A3B34] dark:text-[#DCE5E0] leading-relaxed">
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
                Komparasi Enam Kitab Tafsir Mu&apos;tabar
              </h2>
              <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                Seluruh kutipan bersumber langsung dari teks kitab digital yang terverifikasi, tanpa mengarang halaman atau riwayat.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTafsirSlug('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  selectedTafsirSlug === 'all'
                    ? 'bg-[#063D30] text-white'
                    : 'bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538]'
                }`}
              >
                Semua ({tafsirs.length})
              </button>
              {tafsirs.map((t) => (
                <button
                  key={t.source.slug}
                  type="button"
                  onClick={() => setSelectedTafsirSlug(t.source.slug)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    selectedTafsirSlug === t.source.slug
                      ? 'bg-[#063D30] text-white'
                      : 'bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538]'
                  }`}
                >
                  {t.source.title.split('(')[0].replace('Tafsir ', '').trim()}
                </button>
              ))}
            </div>
          </div>

          {tafsirs.length === 0 ? (
            <div className="p-6 rounded-xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-sm">
              Data tafsir untuk ayat ini sedang dimuat atau belum tersedia dari sumber API eksternal.
            </div>
          ) : (
            <div className="space-y-5">
              {tafsirs
                .filter((t) => selectedTafsirSlug === 'all' || t.source.slug === selectedTafsirSlug)
                .map((t) => (
                  <article
                    key={t.id}
                    className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE4D7] dark:border-[#124538] pb-3">
                      <div>
                        <p className="text-xs text-[#7A6438] dark:text-[#C7A56B] font-semibold">
                          {t.source.methodology} · {t.source.era}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-0.5">
                          {t.source.title}
                        </h3>
                        <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                          Penulis: {t.source.author}
                        </p>
                      </div>
                      {t.source.arabicTitle && (
                        <span className="font-arabic-standard text-lg text-[#063D30] dark:text-[#C7A56B]">
                          {t.source.arabicTitle}
                        </span>
                      )}
                    </div>

                    <div className="space-y-3">
                      <p
                        className={`text-sm leading-relaxed text-[#14241E] dark:text-[#EAE4D7] whitespace-pre-line ${
                          t.language === 'ar' ? 'font-arabic-standard text-xl text-right' : ''
                        }`}
                      >
                        {t.coreExplanation}
                      </p>

                      {t.arabicExcerpt && t.language !== 'ar' && (
                        <details className="pt-2">
                          <summary className="text-xs font-semibold text-[#063D30] dark:text-[#C7A56B] cursor-pointer">
                            Tampilkan Naskah Kitab Arab Asli
                          </summary>
                          <p className="mt-3 p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] font-arabic-standard text-xl text-right leading-[2.2] text-[#14241E] dark:text-[#F4EFE4]">
                            {t.arabicExcerpt}
                          </p>
                        </details>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#EAE4D7] dark:border-[#124538] text-xs text-[#4A5D55] dark:text-[#B5C4BD]">
                      <div>
                        <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">
                          Dalil &amp; Metodologi:{' '}
                        </span>
                        {t.evidenceDalil}
                      </div>
                      <div>
                        <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">
                          Komparasi Penafsiran:{' '}
                        </span>
                        {t.similaritiesNotes} {t.differencesNotes}
                      </div>
                    </div>

                    <div className="text-[11px] font-mono-data text-[#6B7A73] dark:text-[#90A49B]">
                      Rujukan Terverifikasi: {t.volumePageRef} · Status: {t.verificationStatus}
                    </div>
                  </article>
                ))}
            </div>
          )}
        </section>
      )}

      {/* F. ASBABUN NUZUL */}
      {activeSubTab === 'asbab' && (
        <section className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
              Verifikasi Riwayat Sebab Turunnya Ayat
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-1">
              Asbabun Nuzul QS. {verse.verseKey}
            </h2>
          </div>

          <div className="p-5 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538]">
            <p className="text-base font-medium text-[#063D30] dark:text-white leading-relaxed">
              {asbab.narrationText}
            </p>
          </div>

          <dl className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                Peristiwa &amp; Kronologi
              </dt>
              <dd className="text-[#23322C] dark:text-[#DCE5E0] mt-1">
                {asbab.historicalEvent} ({asbab.chronology})
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                Tokoh &amp; Sahabat Perawi
              </dt>
              <dd className="text-[#23322C] dark:text-[#DCE5E0] mt-1">
                Tokoh: {asbab.figuresInvolved} · Perawi: {asbab.narratorCompanion}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                Sumber Kitab &amp; Status Sanad
              </dt>
              <dd className="text-[#23322C] dark:text-[#DCE5E0] mt-1">
                {asbab.sourceBook} · {asbab.sanadStatus} (Penilaian: {asbab.hadithScholarGrade})
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                Catatan Perbedaan Pendapat Ulama
              </dt>
              <dd className="text-[#23322C] dark:text-[#DCE5E0] mt-1">{asbab.scholarlyDifferences}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* G. HUKUM DAN KANDUNGAN SYARIAT */}
      {activeSubTab === 'fiqh' && (
        <section className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
              Fiqh Muqarin &amp; Istinbath Syariat
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-1">
              Hukum, Adab Syariat &amp; Komparasi Pendapat Mazhab
            </h2>
          </div>

          {curatedAnalysis ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]">
                <span className="text-xs font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                  Ranah Pembahasan: {curatedAnalysis.fiqhAndSharia.domain}
                </span>
                <p className="text-sm text-[#14241E] dark:text-white mt-1.5 leading-relaxed">
                  {curatedAnalysis.fiqhAndSharia.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {curatedAnalysis.fiqhAndSharia.madhhabOpinions.map((m) => (
                  <div
                    key={m.madhhab}
                    className="p-5 rounded-xl border border-[#D8D0C0] dark:border-[#124538] space-y-2"
                  >
                    <h3 className="font-display text-xl font-semibold text-[#063D30] dark:text-[#C7A56B]">
                      Mazhab {m.madhhab}
                    </h3>
                    <p className="text-sm text-[#14241E] dark:text-[#E4DFD3] leading-relaxed">
                      {m.opinion}
                    </p>
                    <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                      <strong>Dalil:</strong> {m.dalil}
                    </p>
                    <p className="text-[11px] font-mono-data text-[#7A6438] dark:text-[#C7A56B]">
                      Referensi: {m.reference}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] space-y-2 text-sm text-[#2A3B34] dark:text-[#DCE5E0]">
              <p>
                <strong>Catatan Kajian Fiqh:</strong> Rujukan istinbath hukum ayat QS. {verse.verseKey}{' '}
                dapat ditelaah secara autentik melalui <em>Tafsir Al-Jami&apos; li Ahkam Al-Qur&apos;an</em>{' '}
                (Imam Al-Qurthubi) pada tab Komparasi Tafsir.
              </p>
              <p className="text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
                Status kurasi ringkasan 4 mazhab terstruktur untuk ayat ini: DRAFT (menunggu peninjauan ahli fiqh).
              </p>
            </div>
          )}
        </section>
      )}

      {/* H. PELAJARAN, IMPLEMENTASI & CATATAN PRIBADI */}
      {activeSubTab === 'implementasi' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
                Pemisahan Metodologis: Pengembangan Praktis &amp; Refleksi
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-1">
                Pelajaran &amp; Implementasi Kehidupan
              </h2>
            </div>

            {curatedAnalysis ? (
              <div className="space-y-4 text-sm">
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]">
                  <span className="text-xs font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Pesan Utama
                  </span>
                  <p className="mt-1 text-[#14241E] dark:text-white">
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
                  ].map((item) => (
                    <div key={item.label} className="p-3.5 rounded-xl border border-[#EAE4D7] dark:border-[#124538]">
                      <span className="text-xs font-semibold text-[#063D30] dark:text-[#C7A56B]">
                        {item.label}
                      </span>
                      <p className="text-xs text-[#2A3B34] dark:text-[#DCE5E0] mt-1 leading-relaxed">
                        {item.val}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl border border-[#C7A56B]/40 text-xs text-[#4A5D55] dark:text-[#B5C4BD]">
                  <strong>Refleksi Pribadi:</strong> {curatedAnalysis.lessonsAndImplementation.personalReflection}
                  <div className="mt-2 italic">{curatedAnalysis.lessonsAndImplementation.methodologyNote}</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#2A3B34] dark:text-[#DCE5E0]">
                <p>
                  <strong>Terjemahan &amp; Pesan Inti:</strong> {verse.translationId}
                </p>
                <p className="text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
                  Catatan Metodologi: Bedakan selalu antara tafsir ayat dari kitab mu&apos;tabar (tab Komparasi Tafsir) dengan refleksi praktis pribadi yang Anda tulis di panel samping.
                </p>
              </div>
            )}
          </div>

          {/* Personal Research Notes & Munasabah Links */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#063D30] dark:text-white">
                Catatan Tadabbur &amp; Riset Pribadi
              </h3>

              {!firebaseUser ? (
                <div className="space-y-3 text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                  <p>
                    Masuk dengan akun Google untuk menyimpan catatan tadabbur, riset akademik, dan
                    riwayat belajar ke database PostgreSQL pribadi Anda.
                  </p>
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="px-4 py-2 rounded-lg bg-[#063D30] text-white font-semibold cursor-pointer"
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
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-xs"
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
                      className="w-full px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingNote || !noteInput.trim()}
                      className="px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingNote ? 'Menyimpan...' : 'Simpan Catatan'}
                    </button>
                  </form>

                  <div className="space-y-2 pt-2 border-t border-[#EAE4D7] dark:border-[#124538]">
                    {verseNotes.length === 0 ? (
                      <p className="text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
                        Belum ada catatan pribadi untuk ayat ini.
                      </p>
                    ) : (
                      verseNotes.map((n) => (
                        <div
                          key={n.id}
                          className="p-3 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] flex items-start justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#7A6438] dark:text-[#C7A56B] uppercase">
                              {n.noteType}
                            </span>
                            <p className="text-[#14241E] dark:text-white mt-1">{n.content}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteNote(n.id)}
                            className="text-[#6B7A73] hover:text-red-600 cursor-pointer"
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
              <div className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-xl font-semibold text-[#063D30] dark:text-white">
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
                      className="p-3 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538] space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#063D30] dark:text-white">
                          {link.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate('verse', { verseKey: otherKey })}
                          className="font-mono-data text-[#7A6438] dark:text-[#C7A56B] underline cursor-pointer"
                        >
                          Buka {otherKey} →
                        </button>
                      </div>
                      <p className="text-[#4A5D55] dark:text-[#B5C4BD]">{link.explanation}</p>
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
