import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { MushafEditionRecord, WorkspaceTab } from '../types/quran';
import { useAuth } from '../context/AuthContext';

interface UlumChapter {
  id: number;
  slug: string;
  orderIndex: number;
  title: string;
  arabicTitle: string;
  definition: string;
  historicalOverview: string;
  detailedExplanation: string;
  exampleVerses: Array<{ verseKey: string; arabicText: string; note: string }>;
  scholarlyOpinions: Array<{ scholar: string; opinion: string; source: string }>;
  bookReferences: string[];
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  reference: string;
}

interface ReferenceRecord {
  id: number;
  category: string;
  title: string;
  arabicTitle: string | null;
  author: string;
  language: string;
  publisher: string | null;
  edition: string | null;
  volumes: string | null;
  chapterScope: string | null;
  sourceUrl: string | null;
  accessLicenseStatus: string;
  verificationStatus: string;
  contentAvailability: string;
}

interface UlumAndReferencesProps {
  mode: 'ulum' | 'mushaf' | 'references';
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

const SAJDAH_VERSES = [
  { key: '7:206', surah: 'Al-A\'raf', status: 'Sunnah (Jumhur)' },
  { key: '13:15', surah: 'Ar-Ra\'d', status: 'Sunnah' },
  { key: '16:50', surah: 'An-Nahl', status: 'Sunnah' },
  { key: '17:109', surah: 'Al-Isra', status: 'Sunnah' },
  { key: '19:58', surah: 'Maryam', status: 'Sunnah' },
  { key: '22:18', surah: 'Al-Hajj (Pertama)', status: 'Sunnah' },
  { key: '22:77', surah: 'Al-Hajj (Kedua)', status: 'Sunnah (Syafi\'i & Hanbali)' },
  { key: '25:60', surah: 'Al-Furqan', status: 'Sunnah' },
  { key: '27:26', surah: 'An-Naml', status: 'Sunnah' },
  { key: '32:15', surah: 'As-Sajdah', status: 'Sunnah (Wajib menurut Hanafi)' },
  { key: '38:24', surah: 'Shad', status: 'Sujud Syukur / Tilawah (Ikhtilaf)' },
  { key: '41:38', surah: 'Fushshilat', status: 'Sunnah' },
  { key: '53:62', surah: 'An-Najm', status: 'Sunnah' },
  { key: '84:21', surah: 'Al-Insyiqaq', status: 'Sunnah' },
  { key: '96:19', surah: 'Al-\'Alaq', status: 'Sunnah' },
];

export const UlumAndReferencesView: React.FC<UlumAndReferencesProps> = ({ mode, onNavigate }) => {
  const { firebaseUser, recordProgress } = useAuth();
  const [chapters, setChapters] = useState<UlumChapter[]>([]);
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('wahyu');
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const [references, setReferences] = useState<ReferenceRecord[]>([]);
  const [editions, setEditions] = useState<MushafEditionRecord[]>([]);
  const [selectedEditionSlug, setSelectedEditionSlug] = useState('madinah-1441');
  const [refCategory, setRefCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      fetch('/api/ulum', { cache: 'no-store' }).then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error((body && body.error) || 'Gagal memuat bab Ulumul Qur\'an dari PostgreSQL.');
        return body;
      }),
      fetch('/api/references', { cache: 'no-store' }).then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error((body && body.error) || 'Gagal memuat referensi kitab dari PostgreSQL.');
        return body;
      }),
    ])
      .then(([uData, rData]) => {
        if (!active) return;
        setChapters(uData.chapters || []);
        setQuiz(uData.quiz || []);
        setReferences(rData.references || []);
        setEditions(rData.editions || []);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.message || 'Gagal memuat data perpustakaan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  if (loading) {
    return (
      <div className="py-12 text-center space-y-4" role="status" aria-live="polite">
        <div className="w-9 h-9 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#4A5D55] dark:text-[#B5C4BD]">Memuat Ulumul Qur&apos;an, edisi mushaf, dan referensi dari PostgreSQL...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4 max-w-lg mx-auto">
        <p className="text-sm text-red-700 dark:text-red-300">{loadError}</p>
        <button
          type="button"
          onClick={() => setReloadTick((t) => t + 1)}
          className="px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-semibold cursor-pointer"
        >
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  // BAGIAN 12: STRUKTUR MUSHAF & TILAWAH
  if (mode === 'mushaf') {
    const activeEdition = editions.find((e) => e.slug === selectedEditionSlug) || editions[0];
    const sajdahTones = [
      'bg-[#063D30] border-[#72C2A8]/40',
      'bg-[#143658] border-[#78A6D8]/40',
      'bg-[#252B54] border-[#9AA6E0]/40',
    ];
    return (
      <div className="space-y-8">
        <div className="bg-gradient-to-br from-[#063D30] via-[#0A4A3B] to-[#143658] border border-[#C7A56B]/45 rounded-2xl p-6 lg:p-8 text-[#F8F5EC]">
          <p className="text-xs uppercase tracking-widest text-[#E5C384]">
            Rasm, Qira&apos;at &amp; Anatomi Mushaf
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-1.5">
            Struktur Mushaf dan Ilmu Tilawah
          </h1>
          <p className="text-sm text-[#E5DEC9] mt-2.5 max-w-3xl leading-relaxed">
            Jumlah halaman dan baris per halaman bukan karakteristik universal teks Al-Qur&apos;an, melainkan
            bergantung pada tata letak edisi cetak mushaf. Demikian pula variasi qira&apos;at mutawatirah
            adalah kekayaan periwayatan sanad sahih, bukan kesalahan teks.
          </p>
        </div>

        {/* Mushaf Edition Selector */}
        <section className="bg-[#1C2747] dark:bg-[#131C36] border border-[#C7A56B]/50 rounded-2xl p-6 space-y-5 text-[#F8F5EC]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Perbandingan Edisi Mushaf Standar
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {editions.map((ed) => (
                <button
                  key={ed.slug}
                  type="button"
                  onClick={() => setSelectedEditionSlug(ed.slug)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedEditionSlug === ed.slug
                      ? 'bg-[#C7A56B] text-[#022C22] font-semibold border border-[#F5DFB3]/60'
                      : 'bg-[#0F172E] border border-[#C7A56B]/30 text-[#DFD8CA] hover:border-[#C7A56B] hover:text-white'
                  }`}
                >
                  {ed.name.split('(')[0].trim()}
                </button>
              ))}
            </div>
          </div>

          {activeEdition && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              <dl className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#143658] border border-[#78A6D8]/45">
                  <dt className="text-[#B8D7F7] font-medium">Total Halaman</dt>
                  <dd className="font-mono-data text-2xl font-semibold text-white mt-1">
                    {activeEdition.totalPages}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#78531E] border border-[#E0BE7F]/50">
                  <dt className="text-[#F5DFB3] font-medium">Total Ayat ({activeEdition.countingSystem})</dt>
                  <dd className="font-mono-data text-2xl font-semibold text-white mt-1">
                    {activeEdition.totalVersesCount.toLocaleString('id-ID')}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#114B4F] border border-[#6CC2C7]/45">
                  <dt className="text-[#B5ECEF] font-medium">Riwayat Qira&apos;at</dt>
                  <dd className="text-sm font-semibold text-white mt-1">
                    {activeEdition.riwayat}
                  </dd>
                </div>
                <div className="col-span-2 sm:col-span-3 p-4 rounded-xl bg-[#5E2430] border border-[#D994A2]/45">
                  <dt className="text-[#F6C8D1] font-medium">Baris &amp; Kaidah Rasm</dt>
                  <dd className="text-sm font-medium text-[#F8F5EC] mt-1">
                    {activeEdition.linesPerPage} · {activeEdition.rasm}
                  </dd>
                </div>
              </dl>

              <div className="lg:col-span-5 p-5 rounded-xl bg-[#063D30] border border-[#C7A56B]/45 text-[#F8F5EC] space-y-2 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-xs uppercase tracking-widest text-[#E5C384]">
                    Catatan Tata Letak &amp; Penerbit
                  </span>
                  <h3 className="font-display text-xl font-semibold text-white">{activeEdition.name}</h3>
                  <p className="text-xs text-[#E5DEC9] leading-relaxed">{activeEdition.layoutNotes}</p>
                </div>
                <p className="text-[11px] font-mono-data text-[#F5DFB3] pt-2">
                  Penerbit: {activeEdition.publisher}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 30 Juz, 60 Hizb, 240 Rubu', Basmalah, Waqaf, Ayat Sajdah */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 rounded-2xl p-6 space-y-4 text-[#F8F5EC]">
            <h2 className="font-display text-2xl font-semibold text-white">
              Unit Pembagian Mushaf &amp; Basmalah
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="p-4 rounded-xl bg-[#0A4E3E] border border-[#72C2A8]/35">
                <dt className="font-semibold text-[#F5DFB3]">30 Juz · 60 Hizb · 240 Rubu&apos;</dt>
                <dd className="text-xs text-[#E8E2D4] mt-1 leading-relaxed">
                  Setiap Juz terbagi menjadi 2 Hizb, dan tiap Hizb dibagi menjadi 4 Rubu&apos; (seperempat hizb)
                  untuk memudahkan pembagian bacaan harian (khatam 30 hari).
                </dd>
              </div>
              <div className="p-4 rounded-xl bg-[#143658] border border-[#78A6D8]/35">
                <dt className="font-semibold text-[#B8D7F7]">7 Manzil &amp; 558 Ruku&apos;</dt>
                <dd className="text-xs text-[#E5ECF4] mt-1 leading-relaxed">
                  7 Manzil memudahkan khatam dalam sepekan (Fami bisyauqin), sedangkan Ruku&apos; (tanda ع pada mushaf
                  Asia Selatan/Indonesia tertentu) menandai kesatuan paragraf tematik saat shalat tarawih/tilawah.
                </dd>
              </div>
              <div className="p-4 rounded-xl bg-[#5A3E1B] border border-[#E0BE7F]/40">
                <dt className="font-semibold text-[#F5DFB3]">Basmalah (114 Kemunculan)</dt>
                <dd className="text-xs text-[#F3EBDC] mt-1 leading-relaxed">
                  Basmalah membuka 113 surah (tidak di awal QS. At-Taubah), namun muncul dua kali di Surah An-Naml:
                  pembuka surah dan di dalam QS. An-Naml: 30 (surat Nabi Sulaiman).
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-[#0F464B] dark:bg-[#0B393E] border border-[#6BC0C5]/45 rounded-2xl p-6 space-y-4 text-[#F8F5EC]">
            <h2 className="font-display text-2xl font-semibold text-white">
              15 Ayat Sajdah (Sujud Tilawah)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SAJDAH_VERSES.map((sv, idx) => (
                <button
                  key={sv.key}
                  type="button"
                  onClick={() => onNavigate('verse', { verseKey: sv.key })}
                  className={`group text-left p-3 rounded-xl border transition-colors text-xs cursor-pointer ${sajdahTones[idx % sajdahTones.length]} hover:bg-[#C7A56B] hover:border-[#F5DFB3]`}
                >
                  <div className="font-mono-data font-semibold text-[#F5DFB3] group-hover:text-[#022C22]">
                    QS. {sv.key} · {sv.surah}
                  </div>
                  <div className="text-[11px] text-[#DFD8CA] group-hover:text-[#14241E] mt-0.5">
                    {sv.status}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // BAGIAN 13: PERPUSTAKAAN REFERENSI KLASIK
  if (mode === 'references') {
    const filteredRefs =
      refCategory === 'all' ? references : references.filter((r) => r.category === refCategory);

    return (
      <div className="space-y-8">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-[#063D30] text-[#F8F5EC] rounded-2xl p-8 border border-[#C7A56B]/30 flex flex-col justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#C7A56B]">
                Katalog Kitab Induk &amp; Transparansi Lisensi
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-2">
                Perpustakaan Referensi Al-Qur&apos;an
              </h1>
              <p className="text-sm text-[#DFD8CA] leading-relaxed mt-3">
                Basis data bibliografi kitab tafsir mu&apos;tabar, induk Ulumul Qur&apos;an, dan kamus bahasa
                Arab klasik. Platform ini membedakan secara jujur antara kitab yang teksnya terintegrasi penuh per
                ayat melalui API publik berlisensi terbuka dan kitab yang baru tersedia dalam bentuk metadata
                bibliografis serta kutipan terverifikasi.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-6">
              {['all', 'Kitab Tafsir', 'Kitab Ulumul Qur\'an', 'Kamus & Bahasa'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRefCategory(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    refCategory === c
                      ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                      : 'bg-[#022C22] text-[#DFD8CA]'
                  }`}
                >
                  {c === 'all' ? `Semua (${references.length})` : c}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 panel-image-frame bg-[#022C22] rounded-2xl overflow-hidden border border-[#C7A56B]/30 relative min-h-[240px]">
            <img
              src="/src/assets/images/madinah_library_arch_1796714799972.jpg"
              alt="Interior perpustakaan riset Islam kontemporer dengan lengkung batu dan rak kitab"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover panel-image-glide"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#022C22]/55 via-transparent to-transparent" />
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredRefs.map((ref) => (
            <article
              key={ref.id}
              className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    {ref.category} · {ref.language}
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-0.5">
                    {ref.title}
                  </h2>
                </div>
                {ref.arabicTitle && (
                  <span className="font-arabic-standard text-lg text-[#063D30] dark:text-[#C7A56B] text-right">
                    {ref.arabicTitle}
                  </span>
                )}
              </div>

              <dl className="text-xs space-y-1 text-[#2A3B34] dark:text-[#DCE5E0]">
                <div><strong>Penulis:</strong> {ref.author}</div>
                <div><strong>Penerbit &amp; Edisi:</strong> {ref.publisher} ({ref.edition})</div>
                <div><strong>Jilid &amp; Cakupan:</strong> {ref.volumes} · {ref.chapterScope}</div>
                <div><strong>Ketersediaan Konten:</strong> {ref.contentAvailability}</div>
                <div><strong>Status Lisensi &amp; Verifikasi:</strong> {ref.accessLicenseStatus} ({ref.verificationStatus})</div>
              </dl>

              {ref.sourceUrl && (
                <a
                  href={ref.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#063D30] dark:text-[#C7A56B] hover:underline pt-1"
                >
                  <span>Tautan Sumber Digital</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    );
  }

  // BAGIAN 7: ULUMUL QUR'AN + QUIZ
  const activeChapter = chapters.find((c) => c.slug === selectedSlug) || chapters[0];
  const score = quiz.reduce((acc, q) => (quizAnswers[q.id] === q.correctIndex ? acc + 1 : acc), 0);

  const handleSubmitQuiz = () => {
    setQuizSubmitted(true);
    if (firebaseUser) {
      recordProgress('quiz', 'ulumul-quran-1', Math.round((score / Math.max(quiz.length, 1)) * 100)).catch(() => {});
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#063D30] text-[#F8F5EC] rounded-2xl p-8 border border-[#C7A56B]/30 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#C7A56B]">
              Perpustakaan Ilmu-Ilmu Al-Qur&apos;an (20 Cabang Pokok)
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-2">
              Ensiklopedia Ulumul Qur&apos;an
            </h1>
            <p className="text-sm text-[#DFD8CA] leading-relaxed mt-3">
              Kumpulan 20 disiplin ilmu Al-Qur&apos;an mulai dari hakikat Wahyu, Nuzulul Qur&apos;an, Asbabun
              Nuzul, Nasikh-Mansukh, Muhkam-Mutasyabih, Qira&apos;at, Rasm Utsmani, hingga Munasabah dan
              Metodologi Tafsir.
            </p>
          </div>
          <div className="pt-5">
            <button
              type="button"
              onClick={() => setShowQuiz((v) => !v)}
              className="px-4 py-2 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-semibold hover:bg-[#D4B680] cursor-pointer"
            >
              {showQuiz ? 'Kembali ke Materi 20 Bab' : 'Uji Pemahaman: Kuis Ulumul Qur\'an'}
            </button>
          </div>
        </div>
        <div className="lg:col-span-4 panel-image-frame bg-[#022C22] rounded-2xl overflow-hidden border border-[#C7A56B]/30 relative min-h-[200px]">
          <img
            src="/src/assets/images/calligraphy_ink_tools_1796714799177.jpg"
            alt="Pena qalam bambu tradisional dan tinta emas di atas kertas manuskrip"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover panel-image-glide"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#022C22]/55 via-transparent to-transparent" />
        </div>
      </section>

      {showQuiz ? (
        <section className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4D7] dark:border-[#124538] pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
                Kuis Ilmiah Ulumul Qur&apos;an
              </h2>
              <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                Setiap soal dilengkapi penjelasan ilmiah dan rujukan kitab mu&apos;tabar.
              </p>
            </div>
            {quizSubmitted && (
              <div className="font-mono-data text-lg font-semibold text-[#063D30] dark:text-[#C7A56B]">
                Skor: {score} / {quiz.length}
              </div>
            )}
          </div>

          <div className="space-y-6">
            {quiz.map((q, idx) => (
              <div key={q.id} className="space-y-3">
                <h3 className="text-sm font-semibold text-[#14241E] dark:text-white">
                  {idx + 1}. {q.question}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oIdx) => {
                    const chosen = quizAnswers[q.id] === oIdx;
                    const isRight = quizSubmitted && oIdx === q.correctIndex;
                    const isWrong = quizSubmitted && chosen && oIdx !== q.correctIndex;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={quizSubmitted}
                        onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`text-left p-3 rounded-xl border text-xs transition-colors cursor-pointer ${
                          isRight
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 text-emerald-900 dark:text-emerald-200'
                            : isWrong
                              ? 'bg-red-50 dark:bg-red-950/60 border-red-600 text-red-900 dark:text-red-200'
                              : chosen
                                ? 'bg-[#063D30] text-white border-[#C7A56B]'
                                : 'bg-[#F8F5EC] dark:bg-[#022C22] border-[#D8D0C0] dark:border-[#124538]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizSubmitted && (
                  <div className="p-3 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] text-xs text-[#2A3B34] dark:text-[#DCE5E0]">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1.5 text-[#063D30] dark:text-[#C7A56B]" />
                    <strong>Penjelasan:</strong> {q.explanation} ({q.reference})
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 pt-2">
            {!quizSubmitted ? (
              <button
                type="button"
                onClick={handleSubmitQuiz}
                className="px-5 py-2.5 rounded-lg bg-[#063D30] text-white text-xs font-semibold cursor-pointer"
              >
                Periksa Jawaban
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuizAnswers({});
                  setQuizSubmitted(false);
                }}
                className="px-5 py-2.5 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-xs font-semibold cursor-pointer"
              >
                Ulangi Kuis
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* 20 Chapters Index */}
          <div className="lg:col-span-4 space-y-1.5 max-h-[680px] overflow-y-auto pr-1">
            {chapters.map((ch) => {
              const active = activeChapter?.slug === ch.slug;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedSlug(ch.slug)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-[#063D30] text-white border-[#C7A56B]'
                      : 'bg-white dark:bg-[#042820] border-[#D8D0C0] dark:border-[#124538] hover:border-[#C7A56B]'
                  }`}
                >
                  <span className="text-xs font-semibold">
                    {String(ch.orderIndex).padStart(2, '0')}. {ch.title}
                  </span>
                  <span className={`font-arabic-standard text-sm ${active ? 'text-[#C7A56B]' : 'text-[#7A6438] dark:text-[#C7A56B]'}`}>
                    {ch.arabicTitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Ulum Chapter Detail */}
          {activeChapter && (
            <article className="lg:col-span-8 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 lg:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE4D7] dark:border-[#124538] pb-4">
                <div>
                  <span className="text-xs font-mono-data text-[#7A6438] dark:text-[#C7A56B]">
                    Bab {activeChapter.orderIndex} dari 20
                  </span>
                  <h2 className="font-display text-3xl font-semibold text-[#063D30] dark:text-white mt-1">
                    {activeChapter.title}
                  </h2>
                </div>
                <span className="font-arabic-standard text-2xl text-[#063D30] dark:text-[#C7A56B]">
                  {activeChapter.arabicTitle}
                </span>
              </div>

              <div className="space-y-4 text-sm text-[#1E2E28] dark:text-[#E4DFD3] leading-relaxed">
                <div>
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Definisi &amp; Ruang Lingkup
                  </h3>
                  <p className="mt-1.5">{activeChapter.definition}</p>
                </div>
                <div>
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Tinjauan Sejarah Ilmu
                  </h3>
                  <p className="mt-1.5">{activeChapter.historicalOverview}</p>
                </div>
                <div>
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Penjelasan Ilmiah Terperinci
                  </h3>
                  <p className="mt-1.5">{activeChapter.detailedExplanation}</p>
                </div>
              </div>

              {activeChapter.exampleVerses.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Contoh Ayat Pendukung
                  </h3>
                  {activeChapter.exampleVerses.map((ev) => (
                    <div
                      key={ev.verseKey}
                      className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538] space-y-2"
                    >
                      <p className="font-arabic-uthmani text-2xl text-right text-[#063D30] dark:text-white">
                        {ev.arabicText}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#4A5D55] dark:text-[#B5C4BD]">{ev.note}</span>
                        <button
                          type="button"
                          onClick={() => onNavigate('verse', { verseKey: ev.verseKey })}
                          className="font-mono-data font-semibold text-[#063D30] dark:text-[#C7A56B] underline cursor-pointer"
                        >
                          Bedah QS. {ev.verseKey} →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeChapter.scholarlyOpinions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Pendapat Ulama &amp; Kaidah
                  </h3>
                  {activeChapter.scholarlyOpinions.map((op, i) => (
                    <div key={i} className="p-4 rounded-xl border border-[#EAE4D7] dark:border-[#124538] text-xs space-y-1">
                      <div className="font-semibold text-[#063D30] dark:text-white">{op.scholar}</div>
                      <p className="text-[#2A3B34] dark:text-[#DCE5E0]">{op.opinion}</p>
                      <div className="font-mono-data text-[11px] text-[#7A6438] dark:text-[#C7A56B]">
                        Rujukan: {op.source}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[#EAE4D7] dark:border-[#124538] text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
                <strong>Referensi Kitab:</strong> {activeChapter.bookReferences.join(' · ')}
              </div>
            </article>
          )}
        </section>
      )}
    </div>
  );
};
