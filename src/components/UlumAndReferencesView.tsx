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

    const refJewelTones = [
      {
        card: 'bg-[#063D30] dark:bg-[#042E24] border-[#72C2A8]/45 hover:border-[#C7A56B]',
        eyebrow: 'text-[#F5DFB3]',
        arabic: 'text-[#E5C384]',
        metaBox: 'bg-[#032A21]/75 border-[#72C2A8]/25',
        label: 'text-[#B8DFD2]',
        link: 'text-[#F5DFB3] hover:text-white',
      },
      {
        card: 'bg-[#143658] dark:bg-[#102B47] border-[#78A6D8]/45 hover:border-[#C7A56B]',
        eyebrow: 'text-[#B8D7F7]',
        arabic: 'text-[#F5DFB3]',
        metaBox: 'bg-[#0C223A]/75 border-[#78A6D8]/25',
        label: 'text-[#BDD9F5]',
        link: 'text-[#B8D7F7] hover:text-white',
      },
      {
        card: 'bg-[#5A3E1B] dark:bg-[#493215] border-[#E0BE7F]/45 hover:border-[#F5DFB3]',
        eyebrow: 'text-[#F5DFB3]',
        arabic: 'text-[#FFE8BC]',
        metaBox: 'bg-[#3A270F]/75 border-[#E0BE7F]/25',
        label: 'text-[#F0D9AA]',
        link: 'text-[#F5DFB3] hover:text-white',
      },
      {
        card: 'bg-[#0F464B] dark:bg-[#0B373B] border-[#6CC2C7]/45 hover:border-[#C7A56B]',
        eyebrow: 'text-[#B5ECEF]',
        arabic: 'text-[#F5DFB3]',
        metaBox: 'bg-[#092C30]/75 border-[#6CC2C7]/25',
        label: 'text-[#BCECEE]',
        link: 'text-[#B5ECEF] hover:text-white',
      },
      {
        card: 'bg-[#54212D] dark:bg-[#431923] border-[#D994A2]/45 hover:border-[#F5DFB3]',
        eyebrow: 'text-[#F6C8D1]',
        arabic: 'text-[#F5DFB3]',
        metaBox: 'bg-[#36131C]/75 border-[#D994A2]/25',
        label: 'text-[#F3CFD6]',
        link: 'text-[#F6C8D1] hover:text-white',
      },
      {
        card: 'bg-[#252B54] dark:bg-[#1C2142] border-[#969CE0]/45 hover:border-[#C7A56B]',
        eyebrow: 'text-[#CFD3FA]',
        arabic: 'text-[#F5DFB3]',
        metaBox: 'bg-[#171B38]/75 border-[#969CE0]/25',
        label: 'text-[#D6DAFA]',
        link: 'text-[#CFD3FA] hover:text-white',
      },
    ];

    return (
      <div className="space-y-8">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-gradient-to-br from-[#063D30] via-[#0A4A3B] to-[#143658] text-[#F8F5EC] rounded-2xl p-8 border border-[#C7A56B]/45 flex flex-col justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#E5C384]">
                Katalog Kitab Induk &amp; Transparansi Lisensi
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-2">
                Perpustakaan Referensi Al-Qur&apos;an
              </h1>
              <p className="text-sm text-[#E5DEC9] leading-relaxed mt-3">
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
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    refCategory === c
                      ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                      : 'bg-[#022C22]/85 border border-[#C7A56B]/30 text-[#DFD8CA] hover:text-white'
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
          {filteredRefs.map((ref, idx) => {
            const tone = refJewelTones[idx % refJewelTones.length];
            const hasSafeUrl = ref.sourceUrl && /^https?:\/\//i.test(ref.sourceUrl);
            return (
              <article
                key={ref.id}
                className={`border rounded-2xl p-6 space-y-4 text-[#F8F5EC] transition-colors flex flex-col justify-between ${tone.card}`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className={`text-xs font-semibold ${tone.eyebrow}`}>
                        {ref.category} · {ref.language}
                      </span>
                      <h2 className="font-display text-2xl font-semibold text-white mt-0.5">
                        {ref.title}
                      </h2>
                    </div>
                    {ref.arabicTitle && (
                      <span className={`font-arabic-standard text-lg text-right shrink-0 ${tone.arabic}`}>
                        {ref.arabicTitle}
                      </span>
                    )}
                  </div>

                  <dl className={`text-xs space-y-1.5 rounded-xl p-4 border text-[#F2EEE4] ${tone.metaBox}`}>
                    <div>
                      <strong className={tone.label}>Penulis:</strong> {ref.author}
                    </div>
                    <div>
                      <strong className={tone.label}>Penerbit &amp; Edisi:</strong> {ref.publisher} ({ref.edition})
                    </div>
                    <div>
                      <strong className={tone.label}>Jilid &amp; Cakupan:</strong> {ref.volumes} · {ref.chapterScope}
                    </div>
                    <div>
                      <strong className={tone.label}>Ketersediaan Konten:</strong> {ref.contentAvailability}
                    </div>
                    <div>
                      <strong className={tone.label}>Status Lisensi &amp; Verifikasi:</strong>{' '}
                      {ref.accessLicenseStatus} ({ref.verificationStatus})
                    </div>
                  </dl>
                </div>

                {hasSafeUrl && (
                  <a
                    href={ref.sourceUrl!}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline pt-1 self-start ${tone.link}`}
                  >
                    <span>Tautan Sumber Digital</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // BAGIAN 7: ULUMUL QUR'AN + QUIZ
  const activeChapter = chapters.find((c) => c.slug === selectedSlug) || chapters[0];
  const score = quiz.reduce((acc, q) => (quizAnswers[q.id] === q.correctIndex ? acc + 1 : acc), 0);

  const ulumJewelTones = [
    {
      surface: 'bg-[#063D30] dark:bg-[#042E24] border-[#72C2A8]/45 hover:border-[#C7A56B]',
      sub: 'text-[#CFE0D9]',
      arabic: 'text-[#E5C384]',
      inner: 'bg-[#032A21]/80 border-[#72C2A8]/30',
    },
    {
      surface: 'bg-[#143658] dark:bg-[#102B47] border-[#78A6D8]/45 hover:border-[#C7A56B]',
      sub: 'text-[#CCE0F5]',
      arabic: 'text-[#F5DFB3]',
      inner: 'bg-[#0C223A]/80 border-[#78A6D8]/30',
    },
    {
      surface: 'bg-[#5A3E1B] dark:bg-[#493215] border-[#E0BE7F]/45 hover:border-[#F5DFB3]',
      sub: 'text-[#EFE1C6]',
      arabic: 'text-[#FFE8BC]',
      inner: 'bg-[#3A270F]/80 border-[#E0BE7F]/30',
    },
    {
      surface: 'bg-[#0F464B] dark:bg-[#0B373B] border-[#6CC2C7]/45 hover:border-[#C7A56B]',
      sub: 'text-[#C8EBED]',
      arabic: 'text-[#F5DFB3]',
      inner: 'bg-[#092C30]/80 border-[#6CC2C7]/30',
    },
    {
      surface: 'bg-[#54212D] dark:bg-[#431923] border-[#D994A2]/45 hover:border-[#F5DFB3]',
      sub: 'text-[#F2D9DF]',
      arabic: 'text-[#F5DFB3]',
      inner: 'bg-[#36131C]/80 border-[#D994A2]/30',
    },
    {
      surface: 'bg-[#252B54] dark:bg-[#1C2142] border-[#969CE0]/45 hover:border-[#C7A56B]',
      sub: 'text-[#D6DAFA]',
      arabic: 'text-[#F5DFB3]',
      inner: 'bg-[#171B38]/80 border-[#969CE0]/30',
    },
  ];

  const handleSubmitQuiz = () => {
    setQuizSubmitted(true);
    if (firebaseUser) {
      recordProgress('quiz', 'ulumul-quran-1', Math.round((score / Math.max(quiz.length, 1)) * 100)).catch(() => {});
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-gradient-to-br from-[#063D30] via-[#0A4A3B] to-[#143658] text-[#F8F5EC] rounded-2xl p-8 border border-[#C7A56B]/45 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#E5C384]">
              Perpustakaan Ilmu-Ilmu Al-Qur&apos;an (20 Cabang Pokok)
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-2">
              Ensiklopedia Ulumul Qur&apos;an
            </h1>
            <p className="text-sm text-[#E5DEC9] leading-relaxed mt-3">
              Kumpulan 20 disiplin ilmu Al-Qur&apos;an mulai dari hakikat Wahyu, Nuzulul Qur&apos;an, Asbabun
              Nuzul, Nasikh-Mansukh, Muhkam-Mutasyabih, Qira&apos;at, Rasm Utsmani, hingga Munasabah dan
              Metodologi Tafsir.
            </p>
          </div>
          <div className="pt-5">
            <button
              type="button"
              onClick={() => setShowQuiz((v) => !v)}
              className="px-4 py-2 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-semibold hover:bg-[#DFB76E] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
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
        <section className="bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#78A6D8]/30 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                Kuis Ilmiah Ulumul Qur&apos;an
              </h2>
              <p className="text-xs text-[#CCE0F5]">
                Setiap soal dilengkapi penjelasan ilmiah dan rujukan kitab mu&apos;tabar.
              </p>
            </div>
            {quizSubmitted && (
              <div className="font-mono-data text-lg font-semibold text-[#F5DFB3]">
                Skor: {score} / {quiz.length}
              </div>
            )}
          </div>

          <div className="space-y-6">
            {quiz.map((q, idx) => (
              <div key={q.id} className="p-5 rounded-xl bg-[#0C223A]/85 border border-[#78A6D8]/25 space-y-3">
                <h3 className="text-sm font-semibold text-white">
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
                            ? 'bg-[#063D30] border-[#72C2A8] text-white font-semibold'
                            : isWrong
                              ? 'bg-[#54212D] border-[#D994A2] text-[#F6C8D1]'
                              : chosen
                                ? 'bg-[#C7A56B] text-[#022C22] border-[#F5DFB3] font-semibold'
                                : 'bg-[#143658] border-[#78A6D8]/35 text-[#EAF2FA] hover:border-[#C7A56B]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizSubmitted && (
                  <div className="p-3.5 rounded-lg bg-[#063D30] border border-[#72C2A8]/35 text-xs text-[#E4EDE9]">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1.5 text-[#F5DFB3]" />
                    <strong className="text-[#F5DFB3]">Penjelasan:</strong> {q.explanation} ({q.reference})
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
                className="px-5 py-2.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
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
                className="px-5 py-2.5 rounded-lg bg-[#063D30] hover:bg-[#0A5745] border border-[#C7A56B]/45 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ulangi Kuis
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* 20 Chapters Index */}
          <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
            {chapters.map((ch, idx) => {
              const active = activeChapter?.slug === ch.slug;
              const tone = ulumJewelTones[idx % ulumJewelTones.length];
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedSlug(ch.slug)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-[#C7A56B] dark:bg-[#DFB76E] text-[#022C22] border-[#022C22] dark:border-white shadow-md'
                      : `${tone.surface} text-[#F8F5EC]`
                  }`}
                >
                  <span className="text-xs font-semibold">
                    {String(ch.orderIndex).padStart(2, '0')}. {ch.title}
                  </span>
                  <span className={`font-arabic-standard text-sm shrink-0 ${active ? 'text-[#022C22]' : tone.arabic}`}>
                    {ch.arabicTitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Ulum Chapter Detail */}
          {activeChapter && (
            <article className="lg:col-span-8 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#C7A56B]/30 pb-4">
                <div>
                  <span className="text-xs font-mono-data text-[#F5DFB3]">
                    Bab {activeChapter.orderIndex} dari 20
                  </span>
                  <h2 className="font-display text-3xl font-semibold text-white mt-1">
                    {activeChapter.title}
                  </h2>
                </div>
                <span className="font-arabic-standard text-2xl text-[#E5C384]">
                  {activeChapter.arabicTitle}
                </span>
              </div>

              <div className="space-y-4 text-sm leading-relaxed">
                <div className="p-4 rounded-xl bg-[#143658]/90 border border-[#78A6D8]/40">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#B8D7F7]">
                    Definisi &amp; Ruang Lingkup
                  </h3>
                  <p className="mt-1.5 text-[#F2F6FB]">{activeChapter.definition}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#0F464B]/90 border border-[#6CC2C7]/40">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#B5ECEF]">
                    Tinjauan Sejarah Ilmu
                  </h3>
                  <p className="mt-1.5 text-[#EEF9FA]">{activeChapter.historicalOverview}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#032A21]/85 border border-[#72C2A8]/35">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                    Penjelasan Ilmiah Terperinci
                  </h3>
                  <p className="mt-1.5 text-[#E8E2D4]">{activeChapter.detailedExplanation}</p>
                </div>
              </div>

              {activeChapter.exampleVerses.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                    Contoh Ayat Pendukung
                  </h3>
                  {activeChapter.exampleVerses.map((ev, idx) => {
                    const tone = ulumJewelTones[(idx + 2) % ulumJewelTones.length];
                    return (
                      <div
                        key={ev.verseKey}
                        className={`p-4 rounded-xl border space-y-2 ${tone.surface}`}
                      >
                        <p className="font-arabic-uthmani text-2xl text-right text-white">
                          {ev.arabicText}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className={tone.sub}>{ev.note}</span>
                          <button
                            type="button"
                            onClick={() => onNavigate('verse', { verseKey: ev.verseKey })}
                            className="px-3 py-1 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] font-mono-data font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            Bedah QS. {ev.verseKey} →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeChapter.scholarlyOpinions.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                    Pendapat Ulama &amp; Kaidah
                  </h3>
                  {activeChapter.scholarlyOpinions.map((op, i) => {
                    const tone = ulumJewelTones[(i + 4) % ulumJewelTones.length];
                    return (
                      <div key={i} className={`p-4 rounded-xl border text-xs space-y-1.5 ${tone.surface}`}>
                        <div className="font-semibold text-[#F5DFB3] text-sm">{op.scholar}</div>
                        <p className="text-[#F8F5EC] leading-relaxed">{op.opinion}</p>
                        <div className={`font-mono-data text-[11px] ${tone.sub}`}>
                          Rujukan: {op.source}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 border-t border-[#C7A56B]/30 text-xs text-[#DFD8CA]">
                <strong className="text-[#F5DFB3]">Referensi Kitab:</strong> {activeChapter.bookReferences.join(' · ')}
              </div>
            </article>
          )}
        </section>
      )}
    </div>
  );
};
