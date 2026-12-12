import React, { useMemo, useState } from 'react';
import { Info, Pause, Play, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OverviewData, SurahSummary, WorkspaceTab } from '../types/quran';

interface DashboardViewProps {
  overview: OverviewData;
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string; query?: string }) => void;
}

const JUZ_DARK_PALETTE = [
  '#022C22', // Deep Dark Emerald
  '#1E3A8A', // Deep Midnight Navy
  '#78350F', // Deep Dark Bronze
  '#0F766E', // Deep Petrol Teal
  '#312E81', // Deep Indigo
  '#5C2606', // Deep Mahogany Umber
];

export const DashboardView: React.FC<DashboardViewProps> = ({ overview, onNavigate }) => {
  const [chartSort, setChartSort] = useState<'mushaf' | 'revelation'>('mushaf');
  const [surahRange, setSurahRange] = useState<'all' | '1-30' | '31-60' | '61-90' | '91-114'>('all');
  const [compositionMetric, setCompositionMetric] = useState<'surahs' | 'verses'>('surahs');
  const [listOrder, setListOrder] = useState<'mushaf' | 'revelation'>('mushaf');
  const [isIndexFlowPaused, setIsIndexFlowPaused] = useState(false);
  const [chartFlowMode, setChartFlowMode] = useState<'flow' | 'static'>('flow');
  const [isChartFlowPaused, setIsChartFlowPaused] = useState(false);
  const [juzFlowMode, setJuzFlowMode] = useState<'flow' | 'static'>('flow');
  const [isJuzFlowPaused, setIsJuzFlowPaused] = useState(false);
  const [activeMethodologyModal, setActiveMethodologyModal] = useState<{
    title: string;
    value: string;
    explanation: string;
    source: string;
  } | null>(null);
  const [hoveredSurah, setHoveredSurah] = useState<SurahSummary | null>(null);

  const { stats, methodology, juzDistribution, surahsSummary } = overview;

  const sortedIndexSurahs = useMemo(() => {
    const copy = [...surahsSummary];
    if (listOrder === 'revelation') {
      copy.sort((a, b) => (a.revelationOrder ?? 999) - (b.revelationOrder ?? 999));
    } else {
      copy.sort((a, b) => a.number - b.number);
    }
    return copy;
  }, [surahsSummary, listOrder]);

  const sortedChartSurahs = useMemo(() => {
    const copy = [...surahsSummary];
    if (chartSort === 'revelation') {
      copy.sort((a, b) => (a.revelationOrder ?? 999) - (b.revelationOrder ?? 999));
    } else {
      copy.sort((a, b) => a.number - b.number);
    }
    return copy;
  }, [surahsSummary, chartSort]);

  const maxVerseInSurah = useMemo(
    () => Math.max(...surahsSummary.map((s) => s.verseCount), 286),
    [surahsSummary]
  );

  const maxJuzVerses = useMemo(
    () => Math.max(...juzDistribution.map((j) => j.verseCount), 1),
    [juzDistribution]
  );

  const displayedSurahChartData = useMemo(() => {
    let slice = sortedChartSurahs;
    if (surahRange === '1-30') slice = sortedChartSurahs.slice(0, 30);
    else if (surahRange === '31-60') slice = sortedChartSurahs.slice(30, 60);
    else if (surahRange === '61-90') slice = sortedChartSurahs.slice(60, 90);
    else if (surahRange === '91-114') slice = sortedChartSurahs.slice(90, 114);

    return slice.map((s, idx) => {
      const orderNum = chartSort === 'mushaf' ? s.number : (s.revelationOrder ?? idx + 1);
      return {
        ...s,
        orderNum,
        shortLabel: `${orderNum}. ${s.nameLatin}`,
        verseCountLabel: s.verseCount.toLocaleString('id-ID'),
      };
    });
  }, [sortedChartSurahs, surahRange, chartSort]);

  const surahChartYAxisMax = useMemo(() => {
    const peak = Math.max(...displayedSurahChartData.map((s) => s.verseCount), 10);
    return Math.ceil((peak * 1.16) / 20) * 20;
  }, [displayedSurahChartData]);

  const loopedSurahChartData = useMemo(
    () => [
      ...displayedSurahChartData.map((d) => ({ ...d, loopKey: `a-${d.number}` })),
      ...displayedSurahChartData.map((d) => ({ ...d, loopKey: `b-${d.number}` })),
    ],
    [displayedSurahChartData]
  );

  const juzChartData = useMemo(
    () =>
      juzDistribution.map((j, idx) => ({
        ...j,
        label: `Juz ${j.juzNumber}`,
        verseCountLabel: j.verseCount.toLocaleString('id-ID'),
        sharePct: ((j.verseCount / Math.max(stats.totalVerses, 1)) * 100).toFixed(1),
        fillColor: JUZ_DARK_PALETTE[idx % JUZ_DARK_PALETTE.length],
      })),
    [juzDistribution, stats.totalVerses]
  );

  const juzChartYAxisMax = useMemo(() => {
    return Math.ceil((maxJuzVerses * 1.15) / 50) * 50;
  }, [maxJuzVerses]);

  const loopedJuzChartData = useMemo(
    () => [
      ...juzChartData.map((j) => ({ ...j, loopKey: `juz-a-${j.juzNumber}` })),
      ...juzChartData.map((j) => ({ ...j, loopKey: `juz-b-${j.juzNumber}` })),
    ],
    [juzChartData]
  );

  const statItems = [
    {
      label: 'Total Surah',
      value: stats.totalSurahs.toLocaleString('id-ID'),
      sub: 'Urutan Mushaf 1–114',
      title: '114 Surah Al-Qur\'an',
      explanation:
        'Seluruh Al-Qur\'an tersusun atas 114 surah yang bersifat tauqifi/ijma\' sahabat dalam Mushaf Imam Utsmani, diawali Surah Al-Fatihah (7 ayat) dan ditutup Surah An-Nas (6 ayat).',
      source: 'Mushaf Standar Utsmani & Al-Itqan fi Ulum Al-Qur\'an',
      cardClass: 'bg-[#063D30] dark:bg-[#084D3D] border-[#C7A56B]/55 hover:border-[#C7A56B]',
      labelClass: 'text-[#E4C993]',
      subClass: 'text-[#D2DFDA]',
      iconClass: 'text-[#C7A56B]',
    },
    {
      label: 'Total Ayat (Kufah)',
      value: stats.totalVerses.toLocaleString('id-ID'),
      sub: 'Standar Hafs / Kufi',
      title: 'Metodologi Penghitungan Ayat',
      explanation: methodology.verseCounting,
      source: 'Al-Bayan fi \'Add Ay Al-Qur\'an — Abu \'Amr Ad-Dani & Dataset Tanzil 1.1',
      cardClass: 'bg-[#163A5F] dark:bg-[#1A4673] border-[#6FA1D6]/45 hover:border-[#9AC2EC]',
      labelClass: 'text-[#B8D7F7]',
      subClass: 'text-[#D5E6F7]',
      iconClass: 'text-[#9AC2EC]',
    },
    {
      label: 'Struktur Pembagian',
      value: `${stats.totalJuz} · ${stats.totalHizb} · ${stats.totalRubu}`,
      sub: 'Juz · Hizb · Rubu\'',
      title: 'Pembagian Juz, Hizb, dan Rubu\'',
      explanation:
        'Untuk memudahkan tilawah dan hafalan, para ulama membagi mushaf menjadi 30 Juz (masing-masing 2 Hizb = 60 Hizb, dan setiap Hizb terbagi menjadi 4 Rubu\' = 240 Rubu\'). Pembagian ini bersifat ijtihadi teknis, bukan bagian dari teks wahyu.',
      source: 'Al-Itqan fi Ulum Al-Qur\'an & LPMQ Kemenag RI',
      cardClass: 'bg-[#78531E] dark:bg-[#8A6124] border-[#E0BE7F]/50 hover:border-[#F0D49B]',
      labelClass: 'text-[#F5DFB3]',
      subClass: 'text-[#EFE2C8]',
      iconClass: 'text-[#F5DFB3]',
    },
    {
      label: 'Halaman Mushaf Madinah',
      value: stats.totalPagesMadinah.toLocaleString('id-ID'),
      sub: '15 Baris · Ayat Pojok',
      title: 'Jumlah Halaman Bergantung Edisi Mushaf',
      explanation: methodology.pageAndLineCount,
      source: 'Mujamma\' Al-Malik Fahd (Madinah) & LPMQ Kemenag RI',
      cardClass: 'bg-[#114B4F] dark:bg-[#165D62] border-[#6CC2C7]/45 hover:border-[#92DCE0]',
      labelClass: 'text-[#B5ECEF]',
      subClass: 'text-[#D4F0F2]',
      iconClass: 'text-[#92DCE0]',
    },
    {
      label: 'Total Kata (Tokenisasi)',
      value: stats.totalWords.toLocaleString('id-ID'),
      sub: 'Korpus Imla\'i Sederhana',
      title: 'Metode Tokenisasi Kata',
      explanation: methodology.wordTokenization,
      source: 'Komputasi Langsung PostgreSQL atas Korpus Tanzil Imla\'i Sederhana',
      cardClass: 'bg-[#5E2430] dark:bg-[#702B3A] border-[#D994A2]/45 hover:border-[#EDAEC0]',
      labelClass: 'text-[#F6C8D1]',
      subClass: 'text-[#F2DDE2]',
      iconClass: 'text-[#F0B4C0]',
    },
    {
      label: 'Total Huruf Dasar',
      value: stats.totalLetters.toLocaleString('id-ID'),
      sub: 'Tanpa Harakat/Tasydid',
      title: 'Konvensi Penghitungan Huruf',
      explanation: methodology.letterCounting,
      source: 'Komputasi Korpus Tanzil + Perbandingan Literatur Klasik Ibnu Katsir',
      cardClass: 'bg-[#2B305C] dark:bg-[#353B70] border-[#969CE0]/45 hover:border-[#B6BBF2]',
      labelClass: 'text-[#CFD3FA]',
      subClass: 'text-[#E1E4FA]',
      iconClass: 'text-[#B6BBF2]',
    },
    {
      label: 'Surah Makkiyah',
      value: stats.makkiyahSurahCount.toLocaleString('id-ID'),
      sub: `${stats.makkiyahVerseCount.toLocaleString('id-ID')} ayat · Sebelum Hijrah`,
      title: 'Klasifikasi Makkiyah',
      explanation: methodology.makkiyahMadaniyahNote,
      source: 'Al-Burhan (Az-Zarkasyi) & Al-Itqan (As-Suyuthi)',
      cardClass: 'bg-[#2E4B27] dark:bg-[#395D31] border-[#99C28E]/45 hover:border-[#B8DDB0]',
      labelClass: 'text-[#CDEBC5]',
      subClass: 'text-[#E0EFE0]',
      iconClass: 'text-[#B8DDB0]',
    },
    {
      label: 'Surah Madaniyah',
      value: stats.madaniyahSurahCount.toLocaleString('id-ID'),
      sub: `${stats.madaniyahVerseCount.toLocaleString('id-ID')} ayat · Sesudah Hijrah`,
      title: 'Klasifikasi Madaniyah',
      explanation: methodology.makkiyahMadaniyahNote,
      source: 'Al-Burhan (Az-Zarkasyi) & LPMQ Kemenag RI',
      cardClass: 'bg-[#6E3621] dark:bg-[#824129] border-[#E0A188]/45 hover:border-[#F0BEA8]',
      labelClass: 'text-[#F7D3C5]',
      subClass: 'text-[#F2E0D8]',
      iconClass: 'text-[#F0BEA8]',
    },
  ];

  const makkiyahPct = ((stats.makkiyahSurahCount / stats.totalSurahs) * 100).toFixed(1);
  const madaniyahPct = ((stats.madaniyahSurahCount / stats.totalSurahs) * 100).toFixed(1);
  const makkiyahVersePct = ((stats.makkiyahVerseCount / Math.max(stats.totalVerses, 1)) * 100).toFixed(1);
  const madaniyahVersePct = ((stats.madaniyahVerseCount / Math.max(stats.totalVerses, 1)) * 100).toFixed(1);

  const compositionChartData = useMemo(() => {
    if (compositionMetric === 'verses') {
      return [
        {
          category: 'Ayat Makkiyah',
          shortLabel: 'Makkiyah (Pra-Hijrah)',
          value: stats.makkiyahVerseCount,
          formattedLabel: `${stats.makkiyahVerseCount.toLocaleString('id-ID')} ayat (${makkiyahVersePct}%)`,
          surahs: stats.makkiyahSurahCount,
          verses: stats.makkiyahVerseCount,
          pct: makkiyahVersePct,
          fill: 'url(#dashMakkiyahGrad)',
        },
        {
          category: 'Ayat Madaniyah',
          shortLabel: 'Madaniyah (Pasca-Hijrah)',
          value: stats.madaniyahVerseCount,
          formattedLabel: `${stats.madaniyahVerseCount.toLocaleString('id-ID')} ayat (${madaniyahVersePct}%)`,
          surahs: stats.madaniyahSurahCount,
          verses: stats.madaniyahVerseCount,
          pct: madaniyahVersePct,
          fill: 'url(#dashMadaniyahGrad)',
        },
      ];
    }
    return [
      {
        category: 'Surah Makkiyah',
        shortLabel: 'Makkiyah (Pra-Hijrah)',
        value: stats.makkiyahSurahCount,
        formattedLabel: `${stats.makkiyahSurahCount} surah (${makkiyahPct}%)`,
        surahs: stats.makkiyahSurahCount,
        verses: stats.makkiyahVerseCount,
        pct: makkiyahPct,
        fill: 'url(#dashMakkiyahGrad)',
      },
      {
        category: 'Surah Madaniyah',
        shortLabel: 'Madaniyah (Pasca-Hijrah)',
        value: stats.madaniyahSurahCount,
        formattedLabel: `${stats.madaniyahSurahCount} surah (${madaniyahPct}%)`,
        surahs: stats.madaniyahSurahCount,
        verses: stats.madaniyahVerseCount,
        pct: madaniyahPct,
        fill: 'url(#dashMadaniyahGrad)',
      },
    ];
  }, [compositionMetric, stats, makkiyahPct, madaniyahPct, makkiyahVersePct, madaniyahVersePct]);

  return (
    <div className="space-y-12">
      {/* Hero Section: Full-Width Manuscript Showcase */}
      <section className="w-full">
        <div className="w-full panel-image-frame relative rounded-2xl overflow-hidden border border-[#C7A56B]/30 bg-[#022C22] h-[260px] sm:h-[320px]">
          <img
            src="/src/assets/images/hero_quran_manuscript_1796714798363.jpg"
            alt="Manuskrip iluminasi Al-Qur'an klasik dengan ornamen emas antik di meja perpustakaan"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover panel-image-glide"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/90 via-[#022C22]/25 to-transparent flex flex-col justify-end p-6 sm:p-8 min-w-0">
            <p className="text-xs tracking-widest uppercase">
              <span className="emerald-gold-text-dark font-semibold">Kurasi Mushaf &amp; Manuskrip</span>
            </p>
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0 mt-1">
              <p className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl sm:text-3xl whitespace-nowrap">
                <span className="inline-flex items-center gap-6 pr-6">
                  <span className="emerald-gold-text-dark">
                    6.236 Ayat Terverifikasi · 6 Kitab Tafsir Induk
                  </span>
                  <span aria-hidden="true" className="text-sm text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-6 pr-6">
                  <span className="emerald-gold-text-dark">
                    6.236 Ayat Terverifikasi · 6 Kitab Tafsir Induk
                  </span>
                  <span className="text-sm text-[#C7A56B]">✦</span>
                </span>
              </p>
            </div>
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0 mt-1">
              <p className="dashboard-marquee-track dashboard-marquee-track-grand dashboard-marquee-track-reverse text-xs sm:text-sm whitespace-nowrap">
                <span className="inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">
                    Dataset Rasm Utsmani Tanzil 1.1 · LPMQ Kemenag RI · API Quran.com v4
                  </span>
                  <span aria-hidden="true" className="text-[10px] text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">
                    Dataset Rasm Utsmani Tanzil 1.1 · LPMQ Kemenag RI · API Quran.com v4
                  </span>
                  <span className="text-[10px] text-[#C7A56B]">✦</span>
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Slow Editorial Corpus Ticker Strip */}
      <div
        aria-label="Sorotan Korpus Al-Qur'an"
        className="dashboard-marquee-container bg-gradient-to-r from-[#063D30] via-[#143658] to-[#063D30] border border-[#C7A56B]/45 rounded-xl py-3 px-4 overflow-hidden"
      >
        <div className="dashboard-marquee-mask overflow-hidden">
          <div className="dashboard-marquee-track dashboard-marquee-track-grand whitespace-nowrap text-xs sm:text-sm tracking-wide">
            <span className="inline-flex items-center gap-6 pr-6">
              <span className="font-display text-base font-semibold emerald-gold-text-dark">
                {stats.totalSurahs} Surah &amp; {stats.totalVerses.toLocaleString('id-ID')} Ayat Terverifikasi
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span className="emerald-gold-text-dark font-medium">
                {stats.totalJuz} Juz · {stats.totalHizb} Hizb · {stats.totalRubu} Rubu&apos;
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span className="emerald-gold-text-dark font-medium">
                {stats.makkiyahSurahCount} Surah Makkiyah &amp; {stats.madaniyahSurahCount} Surah Madaniyah
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span className="emerald-gold-text-dark font-medium">
                {stats.totalWords.toLocaleString('id-ID')} Token Kata Imla&apos;i · {stats.totalLetters.toLocaleString('id-ID')} Huruf Dasar
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span className="font-display italic emerald-gold-text-dark">
                Tafsir Ibnu Katsir · Ath-Thabari · Al-Qurthubi · Jalalayn · As-Sa&apos;di · Kemenag RI
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
            </span>
            <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-6 pr-6">
              <span className="font-display text-base font-semibold emerald-gold-text-dark">
                {stats.totalSurahs} Surah &amp; {stats.totalVerses.toLocaleString('id-ID')} Ayat Terverifikasi
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span className="emerald-gold-text-dark font-medium">
                {stats.totalJuz} Juz · {stats.totalHizb} Hizb · {stats.totalRubu} Rubu&apos;
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span className="emerald-gold-text-dark font-medium">
                {stats.makkiyahSurahCount} Surah Makkiyah &amp; {stats.madaniyahSurahCount} Surah Madaniyah
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span className="emerald-gold-text-dark font-medium">
                {stats.totalWords.toLocaleString('id-ID')} Token Kata Imla&apos;i · {stats.totalLetters.toLocaleString('id-ID')} Huruf Dasar
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span className="font-display italic emerald-gold-text-dark">
                Tafsir Ibnu Katsir · Ath-Thabari · Al-Qurthubi · Jalalayn · As-Sa&apos;di · Kemenag RI
              </span>
              <span className="text-[#C7A56B]">✦</span>
            </span>
          </div>
        </div>
      </div>

      {/* Full-Width Clickable Statistics Strip (BAGIAN 2) */}
      <section aria-label="Statistik Struktural Al-Qur'an">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0">
              <h2 className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl lg:text-3xl font-semibold whitespace-nowrap">
                <span className="inline-flex items-center gap-6 pr-6">
                  <span className="emerald-gold-text-light">Statistik Struktural Al-Qur&apos;an</span>
                  <span aria-hidden="true" className="text-sm text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-6 pr-6">
                  <span className="emerald-gold-text-light">Statistik Struktural Al-Qur&apos;an</span>
                  <span className="text-sm text-[#C7A56B]">✦</span>
                </span>
              </h2>
            </div>
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0 mt-0.5">
              <p className="dashboard-marquee-track dashboard-marquee-track-grand dashboard-marquee-track-reverse text-sm whitespace-nowrap">
                <span className="inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-light font-medium">
                    Klik setiap metrik untuk meninjau metode penghitungan, variasi riwayat qira&apos;at, dan sumber dataset.
                  </span>
                  <span aria-hidden="true" className="text-xs text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-light font-medium">
                    Klik setiap metrik untuk meninjau metode penghitungan, variasi riwayat qira&apos;at, dan sumber dataset.
                  </span>
                  <span className="text-xs text-[#C7A56B]">✦</span>
                </span>
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-data emerald-gold-text-light font-semibold shrink-0">
            Standar Utama: Hitungan Kufah · Mushaf Madinah
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                setActiveMethodologyModal({
                  title: item.title,
                  value: item.value,
                  explanation: item.explanation,
                  source: item.source,
                })
              }
              className={`text-left p-5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group ${item.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-medium ${item.labelClass}`}>
                  {item.label}
                </span>
                <Info className={`w-3.5 h-3.5 opacity-80 group-hover:opacity-100 shrink-0 ${item.iconClass}`} />
              </div>
              <div className="font-mono-data text-2xl font-semibold text-white mt-2">
                {item.value}
              </div>
              <div className={`text-xs mt-1 ${item.subClass}`}>{item.sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Grafik Panjang Surah (Jumlah Ayat) — Full Width Recharts BarChart */}
      <section className="w-full bg-[#1C2747] dark:bg-[#131C36] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0">
              <h3 className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl lg:text-3xl font-semibold whitespace-nowrap">
                <span className="inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">Grafik Panjang Surah (Jumlah Ayat)</span>
                  <span aria-hidden="true" className="text-xs text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">Grafik Panjang Surah (Jumlah Ayat)</span>
                  <span className="text-xs text-[#C7A56B]">✦</span>
                </span>
              </h3>
            </div>
            <p className="text-xs text-[#CBD5EE] mt-1">
              Tertinggi: QS. Al-Baqarah ({maxVerseInSurah} ayat) · Terpendek: QS. Al-Kawtsar / Al-&apos;Ashr / An-Nashr (3 ayat) · Klik batang untuk membuka surah
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0F172E] border border-[#C7A56B]/30 rounded-lg">
              {(['all', '1-30', '31-60', '61-90', '91-114'] as const).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setSurahRange(range)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    surahRange === range
                      ? 'bg-[#064E3B] text-[#F8F5EC] font-semibold shadow-sm'
                      : 'text-[#D3DCF2] hover:text-white'
                  }`}
                >
                  {range === 'all' ? 'Semua 114' : range}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0F172E] border border-[#C7A56B]/30 rounded-lg">
              <button
                type="button"
                onClick={() => setChartSort('mushaf')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  chartSort === 'mushaf'
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                    : 'text-[#D3DCF2] hover:text-white'
                }`}
              >
                Urutan Mushaf
              </button>
              <button
                type="button"
                onClick={() => setChartSort('revelation')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  chartSort === 'revelation'
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                    : 'text-[#D3DCF2] hover:text-white'
                }`}
              >
                Urutan Wahyu
              </button>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#0F172E] border border-[#C7A56B]/30 rounded-lg">
              {chartFlowMode === 'flow' && (
                <button
                  type="button"
                  onClick={() => setIsChartFlowPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-[#F5DFB3] hover:bg-[#1C2747] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isChartFlowPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Alirkan</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Jeda</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setChartFlowMode((m) => (m === 'flow' ? 'static' : 'flow'))}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  chartFlowMode === 'static'
                    ? 'bg-[#064E3B] text-[#F8F5EC] font-semibold shadow-sm'
                    : 'text-[#D3DCF2] hover:text-white'
                }`}
              >
                {chartFlowMode === 'flow' ? 'Mode Manual' : 'Jalankan Grafik'}
              </button>
            </div>
          </div>
        </div>

        <div className="w-full rounded-xl bg-[#FBF9F5] border-2 border-[#C7A56B]/60 shadow-inner p-3 sm:p-5">
          {chartFlowMode === 'flow' ? (
            <div className="flex items-stretch w-full">
              {/* Pinned Left Y-Axis Scale */}
              <div className="w-[60px] shrink-0 h-[420px] md:h-[460px] bg-[#FBF9F5] z-10 border-r border-slate-300/60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[{ shortLabel: '', verseCount: 0 }]}
                    margin={{ top: 34, right: 0, left: 2, bottom: 20 }}
                  >
                    <XAxis
                      dataKey="shortLabel"
                      height={92}
                      tick={false}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, surahChartYAxisMax]}
                      width={54}
                      tick={{ fontSize: 13, fill: '#334155', fontWeight: 600 }}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                    />
                    <Bar dataKey="verseCount" fill="transparent" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Right-to-Left Gliding Chart Viewport */}
              <div
                className={`flex-1 min-w-0 surah-chart-viewport h-[420px] md:h-[460px] ${
                  isChartFlowPaused ? 'surah-chart-paused' : ''
                }`}
              >
                <div
                  key={`${chartSort}-${surahRange}`}
                  style={{
                    width: `${Math.max(displayedSurahChartData.length * 64, 1440) * 2}px`,
                    animationDuration: `${Math.max(48, Math.round(displayedSurahChartData.length * 2.2))}s`,
                  }}
                  className="surah-chart-track h-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={loopedSurahChartData}
                      margin={{ top: 34, right: 0, left: 0, bottom: 20 }}
                      barCategoryGap="24%"
                    >
                      <defs>
                        <linearGradient id="dashMakkiyahGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#064E3B" />
                          <stop offset="100%" stopColor="#022019" />
                        </linearGradient>
                        <linearGradient id="dashMadaniyahGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#78350F" />
                          <stop offset="100%" stopColor="#451A03" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="4 4"
                        vertical={false}
                        stroke="rgba(15, 23, 42, 0.14)"
                      />
                      <XAxis
                        dataKey="shortLabel"
                        interval={0}
                        angle={-34}
                        textAnchor="end"
                        height={92}
                        tick={{ fontSize: 13, fill: '#1E293B', fontWeight: 600 }}
                        axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                        tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      />
                      <YAxis hide domain={[0, surahChartYAxisMax]} />
                      <Tooltip
                        cursor={{ fill: 'rgba(199, 165, 107, 0.18)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const item = payload[0].payload as SurahSummary & { orderNum: number };
                          const isMadaniyah = item.revelationType === 'Madaniyah';
                          return (
                            <div className="rounded-xl bg-[#0F172E] border border-[#C7A56B]/60 px-4 py-3 text-white shadow-xl space-y-1 min-w-[210px]">
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-xs font-mono-data text-[#F5DFB3]">
                                  {chartSort === 'mushaf' ? `Mushaf #${item.number}` : `Wahyu #${item.revelationOrder ?? '-'}`}
                                </span>
                                <span
                                  className={`text-xs font-semibold ${
                                    isMadaniyah ? 'text-[#FCD34D]' : 'text-[#6EE7B7]'
                                  }`}
                                >
                                  {item.revelationType}
                                </span>
                              </div>
                              <div className="text-base font-semibold">
                                {item.nameLatin}{' '}
                                <span className="font-arabic-standard text-lg text-[#F5DFB3] ml-1">
                                  {item.nameArabic}
                                </span>
                              </div>
                              <div className="text-xs text-[#CBD5EE]">{item.meaningId}</div>
                              <div className="pt-1.5 border-t border-white/15 flex items-center justify-between text-sm font-mono-data font-bold text-[#F5DFB3]">
                                <span>Jumlah Ayat</span>
                                <span>{item.verseCount.toLocaleString('id-ID')} ayat</span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="verseCount"
                        barSize={32}
                        radius={[7, 7, 0, 0]}
                        isAnimationActive={true}
                        animationDuration={750}
                        animationEasing="ease-out"
                        activeBar={{ stroke: '#C7A56B', strokeWidth: 2, fillOpacity: 0.92 }}
                      >
                        <LabelList
                          dataKey="verseCountLabel"
                          position="top"
                          offset={8}
                          fill="#0F172A"
                          fontSize={13}
                          fontWeight={700}
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                        />
                        {loopedSurahChartData.map((entry) => (
                          <Cell
                            key={entry.loopKey}
                            fill={entry.revelationType === 'Madaniyah' ? 'url(#dashMadaniyahGrad)' : 'url(#dashMakkiyahGrad)'}
                            className="cursor-pointer transition-opacity hover:opacity-90"
                            onClick={() => onNavigate('surah-detail', { surahId: entry.number })}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <div
                style={{
                  width: '100%',
                  minWidth:
                    surahRange === 'all'
                      ? `${Math.max(displayedSurahChartData.length * 60, 1200)}px`
                      : `${Math.max(displayedSurahChartData.length * 46, 1080)}px`,
                }}
                className="h-[420px] md:h-[460px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={displayedSurahChartData}
                    margin={{ top: 34, right: 24, left: 8, bottom: 20 }}
                    barCategoryGap="24%"
                  >
                    <defs>
                      <linearGradient id="dashMakkiyahGradStatic" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#064E3B" />
                        <stop offset="100%" stopColor="#022019" />
                      </linearGradient>
                      <linearGradient id="dashMadaniyahGradStatic" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#78350F" />
                        <stop offset="100%" stopColor="#451A03" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="4 4"
                      vertical={false}
                      stroke="rgba(15, 23, 42, 0.14)"
                    />
                    <XAxis
                      dataKey="shortLabel"
                      interval={0}
                      angle={-34}
                      textAnchor="end"
                      height={92}
                      tick={{ fontSize: 13, fill: '#1E293B', fontWeight: 600 }}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                    />
                    <YAxis
                      domain={[0, surahChartYAxisMax]}
                      width={56}
                      tick={{ fontSize: 13, fill: '#334155', fontWeight: 600 }}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(199, 165, 107, 0.18)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload as SurahSummary & { orderNum: number };
                        const isMadaniyah = item.revelationType === 'Madaniyah';
                        return (
                          <div className="rounded-xl bg-[#0F172E] border border-[#C7A56B]/60 px-4 py-3 text-white shadow-xl space-y-1 min-w-[210px]">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs font-mono-data text-[#F5DFB3]">
                                {chartSort === 'mushaf' ? `Mushaf #${item.number}` : `Wahyu #${item.revelationOrder ?? '-'}`}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  isMadaniyah ? 'text-[#FCD34D]' : 'text-[#6EE7B7]'
                                }`}
                              >
                                {item.revelationType}
                              </span>
                            </div>
                            <div className="text-base font-semibold">
                              {item.nameLatin}{' '}
                              <span className="font-arabic-standard text-lg text-[#F5DFB3] ml-1">
                                {item.nameArabic}
                              </span>
                            </div>
                            <div className="text-xs text-[#CBD5EE]">{item.meaningId}</div>
                            <div className="pt-1.5 border-t border-white/15 flex items-center justify-between text-sm font-mono-data font-bold text-[#F5DFB3]">
                              <span>Jumlah Ayat</span>
                              <span>{item.verseCount.toLocaleString('id-ID')} ayat</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="verseCount"
                      barSize={32}
                      radius={[7, 7, 0, 0]}
                      isAnimationActive={true}
                      animationDuration={850}
                      animationEasing="ease-out"
                      activeBar={{ stroke: '#C7A56B', strokeWidth: 2, fillOpacity: 0.92 }}
                    >
                      <LabelList
                        dataKey="verseCountLabel"
                        position="top"
                        offset={8}
                        fill="#0F172A"
                        fontSize={13}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                      />
                      {displayedSurahChartData.map((entry) => (
                        <Cell
                          key={`surah-bar-${entry.number}`}
                          fill={entry.revelationType === 'Madaniyah' ? 'url(#dashMadaniyahGradStatic)' : 'url(#dashMakkiyahGradStatic)'}
                          className="cursor-pointer transition-opacity hover:opacity-90"
                          onClick={() => onNavigate('surah-detail', { surahId: entry.number })}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 text-xs font-mono-data text-[#CBD5EE]">
          <span>
            {chartFlowMode === 'flow'
              ? isChartFlowPaused
                ? 'Grafik dijeda · Klik Alirkan untuk melanjutkan'
                : ''
              : surahRange === 'all'
                ? 'Geser grafik secara horizontal untuk menelusuri seluruh 114 surah'
                : `Menampilkan ${displayedSurahChartData.length} surah (${surahRange})`}
          </span>
          <span className="inline-flex items-center gap-5 font-sans">
            <span className="inline-flex items-center gap-2 text-[#A7F3D0] font-medium">
              <span className="w-3 h-3 rounded-sm bg-[#064E3B] border border-[#A7F3D0]/60 inline-block" aria-hidden="true" />
              Makkiyah ({stats.makkiyahSurahCount} Surah)
            </span>
            <span className="inline-flex items-center gap-2 text-[#FDE68A] font-medium">
              <span className="w-3 h-3 rounded-sm bg-[#78350F] border border-[#FDE68A]/60 inline-block" aria-hidden="true" />
              Madaniyah ({stats.madaniyahSurahCount} Surah)
            </span>
          </span>
        </div>
      </section>

      {/* Grafik Komposisi Surah Makkiyah vs Madaniyah — Full Width Recharts BarChart */}
      <section className="w-full bg-[#1C2747] dark:bg-[#131C36] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0">
              <h3 className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl lg:text-3xl font-semibold whitespace-nowrap">
                <span className="inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">Grafik Komposisi Makkiyah vs Madaniyah</span>
                  <span aria-hidden="true" className="text-xs text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">Grafik Komposisi Makkiyah vs Madaniyah</span>
                  <span className="text-xs text-[#C7A56B]">✦</span>
                </span>
              </h3>
            </div>
            <p className="text-xs text-[#CBD5EE] mt-1">
              Perbandingan proporsi turunnya wahyu sebelum Hijrah ({makkiyahPct}% surah) dan sesudah Hijrah ({madaniyahPct}% surah)
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0F172E] border border-[#C7A56B]/30 rounded-lg">
            <button
              type="button"
              onClick={() => setCompositionMetric('surahs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compositionMetric === 'surahs'
                  ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                  : 'text-[#D3DCF2] hover:text-white'
              }`}
            >
              Berdasarkan Jumlah Surah (114)
            </button>
            <button
              type="button"
              onClick={() => setCompositionMetric('verses')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compositionMetric === 'verses'
                  ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                  : 'text-[#D3DCF2] hover:text-white'
              }`}
            >
              Berdasarkan Jumlah Ayat (6.236)
            </button>
          </div>
        </div>

        <div className="w-full rounded-xl bg-[#FBF9F5] border-2 border-[#C7A56B]/60 shadow-inner p-3 sm:p-6">
          <div className="w-full h-[400px] md:h-[430px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={compositionChartData}
                margin={{ top: 40, right: 32, left: 16, bottom: 16 }}
                barCategoryGap="32%"
              >
                <defs>
                  <linearGradient id="compMakkiyahGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#064E3B" />
                    <stop offset="100%" stopColor="#022019" />
                  </linearGradient>
                  <linearGradient id="compMadaniyahGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#78350F" />
                    <stop offset="100%" stopColor="#451A03" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="rgba(15, 23, 42, 0.14)"
                />
                <XAxis
                  dataKey="shortLabel"
                  interval={0}
                  height={44}
                  tick={{ fontSize: 14, fill: '#0F172A', fontWeight: 700 }}
                  axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                  tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                />
                <YAxis
                  domain={compositionMetric === 'surahs' ? [0, 105] : [0, 5600]}
                  width={68}
                  tickFormatter={(val: number) => val.toLocaleString('id-ID')}
                  tick={{ fontSize: 13, fill: '#334155', fontWeight: 600 }}
                  axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                  tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(199, 165, 107, 0.16)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as (typeof compositionChartData)[number];
                    return (
                      <div className="rounded-xl bg-[#0F172E] border border-[#C7A56B]/60 px-4 py-3 text-white shadow-xl space-y-1.5 min-w-[220px]">
                        <div className="text-sm font-semibold text-[#F5DFB3]">{item.category}</div>
                        <div className="text-xs text-[#CBD5EE]">{item.shortLabel}</div>
                        <div className="pt-1.5 border-t border-white/15 space-y-1 text-xs font-mono-data">
                          <div className="flex justify-between gap-4">
                            <span className="text-[#CBD5EE]">Total Surah:</span>
                            <span className="font-bold text-white">{item.surahs} surah</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#CBD5EE]">Total Ayat:</span>
                            <span className="font-bold text-white">{item.verses.toLocaleString('id-ID')} ayat</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#CBD5EE]">Proporsi:</span>
                            <span className="font-bold text-[#F5DFB3]">{item.pct}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="value"
                  barSize={120}
                  radius={[10, 10, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={800}
                  animationEasing="ease-out"
                  activeBar={{ stroke: '#C7A56B', strokeWidth: 2.5 }}
                >
                  <LabelList
                    dataKey="formattedLabel"
                    position="top"
                    offset={12}
                    fill="#0F172A"
                    fontSize={15}
                    fontWeight={700}
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  />
                  <Cell fill="url(#compMakkiyahGrad)" className="cursor-pointer" />
                  <Cell fill="url(#compMadaniyahGrad)" className="cursor-pointer" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#073D31] border border-[#34D399]/50 text-[#ECFDF5]">
            <span className="inline-flex items-center gap-2 font-semibold text-sm">
              <span className="w-3.5 h-3.5 rounded-sm bg-[#064E3B] border border-[#A7F3D0]/60 shrink-0" aria-hidden="true" />
              <span>Makkiyah ({makkiyahPct}%)</span>
            </span>
            <span className="font-mono-data tabular-nums text-[#A7F3D0] text-sm">
              {stats.makkiyahSurahCount} Surah · {stats.makkiyahVerseCount.toLocaleString('id-ID')} Ayat
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#4A2B08] border border-[#FBBF24]/50 text-[#FEF3C7]">
            <span className="inline-flex items-center gap-2 font-semibold text-sm">
              <span className="w-3.5 h-3.5 rounded-sm bg-[#78350F] border border-[#FDE68A]/60 shrink-0" aria-hidden="true" />
              <span>Madaniyah ({madaniyahPct}%)</span>
            </span>
            <span className="font-mono-data tabular-nums text-[#FDE68A] text-sm">
              {stats.madaniyahSurahCount} Surah · {stats.madaniyahVerseCount.toLocaleString('id-ID')} Ayat
            </span>
          </div>
        </div>
      </section>

      {/* Distribusi Ayat per 30 Juz — Full Width Recharts BarChart */}
      <section className="w-full bg-[#0D3B46] dark:bg-[#062E38] border border-[#C7A56B]/45 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0">
              <h3 className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl lg:text-3xl font-semibold whitespace-nowrap">
                <span className="inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">Distribusi Ayat per 30 Juz</span>
                  <span aria-hidden="true" className="text-xs text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                  <span className="emerald-gold-text-dark">Distribusi Ayat per 30 Juz</span>
                  <span className="text-xs text-[#C7A56B]">✦</span>
                </span>
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="text-xs font-mono-data text-[#E4F0F2]">
              30 Juz · Total {stats.totalVerses.toLocaleString('id-ID')} Ayat
            </span>
            <div className="flex items-center gap-1 p-1 bg-[#06242B] border border-[#C7A56B]/30 rounded-lg">
              {juzFlowMode === 'flow' && (
                <button
                  type="button"
                  onClick={() => setIsJuzFlowPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md text-[#F5DFB3] hover:bg-[#0D3B46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isJuzFlowPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Alirkan</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Jeda</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setJuzFlowMode((m) => (m === 'flow' ? 'static' : 'flow'))}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  juzFlowMode === 'static'
                    ? 'bg-[#064E3B] text-[#F8F5EC] font-semibold shadow-sm'
                    : 'text-[#D3E5E9] hover:text-white'
                }`}
              >
                {juzFlowMode === 'flow' ? 'Mode Manual' : 'Jalankan Grafik'}
              </button>
            </div>
          </div>
        </div>

        <div className="w-full rounded-xl bg-[#FBF9F5] border-2 border-[#C7A56B]/60 shadow-inner p-3 sm:p-5">
          {juzFlowMode === 'flow' ? (
            <div className="flex items-stretch w-full">
              {/* Pinned Left Y-Axis Scale */}
              <div className="w-[60px] shrink-0 h-[420px] md:h-[470px] bg-[#FBF9F5] z-10 border-r border-slate-300/60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[{ label: '', verseCount: 0 }]}
                    margin={{ top: 34, right: 0, left: 2, bottom: 16 }}
                  >
                    <XAxis
                      dataKey="label"
                      height={68}
                      tick={false}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, juzChartYAxisMax]}
                      width={54}
                      tick={{ fontSize: 13, fill: '#334155', fontWeight: 600 }}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                    />
                    <Bar dataKey="verseCount" fill="transparent" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Right-to-Left Gliding & Elegantly Pulsing 30-Juz Chart */}
              <div
                className={`flex-1 min-w-0 surah-chart-viewport h-[420px] md:h-[470px] ${
                  isJuzFlowPaused ? 'surah-chart-paused' : ''
                }`}
              >
                <div
                  style={{
                    width: `${Math.max(juzChartData.length * 64, 1440) * 2}px`,
                    animationDuration: `${Math.max(58, Math.round(juzChartData.length * 2.3))}s`,
                  }}
                  className="surah-chart-track h-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={loopedJuzChartData}
                      margin={{ top: 34, right: 0, left: 0, bottom: 16 }}
                      barCategoryGap="22%"
                    >
                      <CartesianGrid
                        strokeDasharray="4 4"
                        vertical={false}
                        stroke="rgba(15, 23, 42, 0.14)"
                      />
                      <XAxis
                        dataKey="label"
                        interval={0}
                        angle={-30}
                        textAnchor="end"
                        height={68}
                        tick={{ fontSize: 13, fill: '#1E293B', fontWeight: 600 }}
                        axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                        tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      />
                      <YAxis hide domain={[0, juzChartYAxisMax]} />
                      <Tooltip
                        cursor={{ fill: 'rgba(199, 165, 107, 0.18)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const item = payload[0].payload as (typeof juzChartData)[number];
                          return (
                            <div className="rounded-xl bg-[#0F172E] border border-[#C7A56B]/60 px-4 py-3 text-white shadow-xl space-y-1 min-w-[190px]">
                              <div className="text-sm font-semibold text-[#F5DFB3]">{item.label}</div>
                              <div className="pt-1 border-t border-white/15 flex items-center justify-between gap-4 text-sm font-mono-data font-bold">
                                <span>Jumlah Ayat:</span>
                                <span>{item.verseCountLabel} ayat</span>
                              </div>
                              <div className="flex items-center justify-between gap-4 text-xs font-mono-data text-[#CBD5EE]">
                                <span>Porsi Al-Qur&apos;an:</span>
                                <span>{item.sharePct}%</span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="verseCount"
                        barSize={28}
                        radius={[7, 7, 0, 0]}
                        isAnimationActive={true}
                        animationDuration={850}
                        animationEasing="ease-out"
                        activeBar={{ stroke: '#C7A56B', strokeWidth: 2, fillOpacity: 1 }}
                      >
                        <LabelList
                          dataKey="verseCountLabel"
                          position="top"
                          offset={8}
                          fill="#0F172A"
                          fontSize={13}
                          fontWeight={700}
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                        />
                        {loopedJuzChartData.map((entry) => (
                          <Cell
                            key={entry.loopKey}
                            fill={entry.fillColor}
                            className={`juz-bar-pulse-${entry.juzNumber % 6}`}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <div style={{ width: '100%', minWidth: '1160px' }} className="h-[420px] md:h-[470px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={juzChartData}
                    margin={{ top: 34, right: 20, left: 10, bottom: 16 }}
                    barCategoryGap="22%"
                  >
                    <CartesianGrid
                      strokeDasharray="4 4"
                      vertical={false}
                      stroke="rgba(15, 23, 42, 0.14)"
                    />
                    <XAxis
                      dataKey="label"
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={68}
                      tick={{ fontSize: 13, fill: '#1E293B', fontWeight: 600 }}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                    />
                    <YAxis
                      domain={[0, juzChartYAxisMax]}
                      width={56}
                      tick={{ fontSize: 13, fill: '#334155', fontWeight: 600 }}
                      axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                      tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(199, 165, 107, 0.18)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const item = payload[0].payload as (typeof juzChartData)[number];
                        return (
                          <div className="rounded-xl bg-[#0F172E] border border-[#C7A56B]/60 px-4 py-3 text-white shadow-xl space-y-1 min-w-[190px]">
                            <div className="text-sm font-semibold text-[#F5DFB3]">{item.label}</div>
                            <div className="pt-1 border-t border-white/15 flex items-center justify-between gap-4 text-sm font-mono-data font-bold">
                              <span>Jumlah Ayat:</span>
                              <span>{item.verseCountLabel} ayat</span>
                            </div>
                            <div className="flex items-center justify-between gap-4 text-xs font-mono-data text-[#CBD5EE]">
                              <span>Porsi Al-Qur&apos;an:</span>
                              <span>{item.sharePct}%</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="verseCount"
                      barSize={26}
                      radius={[7, 7, 0, 0]}
                      isAnimationActive={true}
                      animationDuration={850}
                      animationEasing="ease-out"
                      activeBar={{ stroke: '#C7A56B', strokeWidth: 2, fillOpacity: 1 }}
                    >
                      <LabelList
                        dataKey="verseCountLabel"
                        position="top"
                        offset={8}
                        fill="#0F172A"
                        fontSize={13}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                      />
                      {juzChartData.map((entry) => (
                        <Cell
                          key={`juz-bar-${entry.juzNumber}`}
                          fill={entry.fillColor}
                          className={`juz-bar-pulse-${entry.juzNumber % 6}`}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {(juzFlowMode === 'static' || isJuzFlowPaused) && (
          <div className="flex flex-wrap justify-between items-center gap-3 text-xs font-mono-data text-[#C8E0E4]">
            <span>
              {juzFlowMode === 'static'
                ? 'Geser grafik secara horizontal untuk melihat distribusi ayat di seluruh 30 Juz'
                : 'Grafik dijeda · Klik Alirkan untuk melanjutkan'}
            </span>
          </div>
        )}
      </section>

      {/* Peta Struktur 114 Surah & Indeks Surah (Urutan Mushaf vs Urutan Wahyu) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Peta Struktur Al-Qur'an (114 Surah Matrix) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="min-w-0 flex-1">
              <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0">
                <h3 className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl font-semibold whitespace-nowrap">
                  <span className="inline-flex items-center gap-5 pr-5">
                    <span className="emerald-gold-text-light">Peta Struktur 114 Surah</span>
                    <span aria-hidden="true" className="text-xs text-[#C7A56B]">✦</span>
                  </span>
                  <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                    <span className="emerald-gold-text-light">Peta Struktur 114 Surah</span>
                    <span className="text-xs text-[#C7A56B]">✦</span>
                  </span>
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4A5D55] dark:text-[#C5D1CC] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#063D30] inline-block" />
                Makkiyah ({stats.makkiyahSurahCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#C7A56B] inline-block" />
                Madaniyah ({stats.madaniyahSurahCount})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-10 sm:grid-cols-12 gap-1.5">
            {surahsSummary.map((s) => {
              const isMadaniyah = s.revelationType === 'Madaniyah';
              return (
                <button
                  key={s.number}
                  type="button"
                  onMouseEnter={() => setHoveredSurah(s)}
                  onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                  title={`${s.number}. ${s.nameLatin} (${s.verseCount} ayat · ${s.revelationType})`}
                  className={`h-8 rounded text-[11px] font-mono-data font-medium transition-transform hover:scale-105 cursor-pointer flex items-center justify-center ${
                    isMadaniyah
                      ? 'bg-[#C7A56B]/85 text-[#022C22] hover:bg-[#C7A56B]'
                      : 'bg-[#063D30] text-[#F8F5EC] hover:bg-[#0A5745]'
                  }`}
                >
                  {s.number}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-[#EAE4D7] dark:border-[#124538] min-h-[48px] flex items-center justify-between text-xs">
            {hoveredSurah ? (
              <div className="flex flex-wrap items-center gap-2 text-[#14241E] dark:text-[#F4EFE4]">
                <span className="font-mono-data font-semibold">QS. {hoveredSurah.number}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold">{hoveredSurah.nameLatin}</span>
                <span className="font-arabic-standard text-base text-[#063D30] dark:text-[#C7A56B]">
                  {hoveredSurah.nameArabic}
                </span>
                <span aria-hidden="true">·</span>
                <span>{hoveredSurah.meaningId}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-data">{hoveredSurah.verseCount} ayat</span>
                <span aria-hidden="true">·</span>
                <span>{hoveredSurah.revelationType}</span>
              </div>
            ) : (
              <span className="text-[#6B7A73] dark:text-[#8FA39A]">
                Arahkan kursor ke salah satu nomor surah untuk melihat ringkasan cepat.
              </span>
            )}
          </div>
        </div>

        {/* Dual List: Urutan Mushaf vs Urutan Wahyu */}
        <div className="lg:col-span-6 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="min-w-0 flex-1">
              <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0">
                <h3 className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl font-semibold whitespace-nowrap">
                  <span className="inline-flex items-center gap-5 pr-5">
                    <span className="emerald-gold-text-dark">Indeks Surah: Mushaf vs Turunnya Wahyu</span>
                    <span aria-hidden="true" className="text-xs text-[#C7A56B]">✦</span>
                  </span>
                  <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                    <span className="emerald-gold-text-dark">Indeks Surah: Mushaf vs Turunnya Wahyu</span>
                    <span className="text-xs text-[#C7A56B]">✦</span>
                  </span>
                </h3>
              </div>
              <p className="text-xs mt-0.5">
                <span className="emerald-gold-text-dark font-medium">
                  Urutan wahyu merujuk daftar masyhur Ibnu Abbas &amp; Jabir bin Zaid dalam Al-Itqan.
                </span>
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#02241C] border border-[#C7A56B]/30 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setListOrder('mushaf')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  listOrder === 'mushaf'
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                    : 'text-[#DFD8CA] hover:text-white'
                }`}
              >
                Urutan Mushaf (1–114)
              </button>
              <button
                type="button"
                onClick={() => setListOrder('revelation')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  listOrder === 'revelation'
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                    : 'text-[#DFD8CA] hover:text-white'
                }`}
              >
                Urutan Wahyu (1–114)
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 text-[11px] text-[#B8D5CA] mb-2.5 px-1">
            <span>
              {isIndexFlowPaused
                ? 'Panel dijeda · Klik Alirkan untuk melanjutkan'
                : 'Panel berjalan ke atas pelan · Arahkan kursor untuk menjeda'}
            </span>
            <button
              type="button"
              onClick={() => setIsIndexFlowPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#02241C] hover:bg-[#0A5241] border border-[#C7A56B]/35 text-[11px] font-medium text-[#F5DFB3] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {isIndexFlowPaused ? (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>Alirkan</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span>Jeda</span>
                </>
              )}
            </button>
          </div>

          <div
            className={`surah-vertical-col h-[410px] rounded-xl bg-[#032A21]/55 border border-[#C7A56B]/25 px-2 py-1 ${
              isIndexFlowPaused ? 'surah-vertical-paused' : ''
            }`}
          >
            <div
              key={listOrder}
              className="surah-vertical-track"
              style={{ animationDuration: `${Math.max(240, sortedIndexSurahs.length * 3)}s` }}
            >
              {[false, true].map((isClone) => (
                <div
                  key={isClone ? 'clone' : 'primary'}
                  aria-hidden={isClone || undefined}
                  className={`${isClone ? 'surah-vertical-clone ' : ''}flex flex-col gap-2 pb-2`}
                >
                  {sortedIndexSurahs.map((s) => {
                    const isMadaniyah = s.revelationType === 'Madaniyah';
                    return (
                      <button
                        key={`${isClone ? 'clone-' : ''}${s.number}`}
                        type="button"
                        tabIndex={isClone ? -1 : undefined}
                        onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                        className={`w-full py-2.5 px-3.5 rounded-xl border flex items-center justify-between gap-4 transition-colors text-left shrink-0 cursor-pointer ${
                          isMadaniyah
                            ? 'bg-[#16425B]/90 hover:bg-[#1C5270] border-[#DFB76E]/35'
                            : 'bg-[#0A5241]/90 hover:bg-[#0D6651] border-[#4FD1C5]/25'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 text-xs font-mono-data font-semibold shrink-0 ${
                              isMadaniyah ? 'text-[#F5DFB3]' : 'text-[#86EFAC]'
                            }`}
                          >
                            {listOrder === 'mushaf'
                              ? `#${s.number}`
                              : `W.${s.revelationOrder ?? '-'}`}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {s.nameLatin}{' '}
                              <span className="font-normal text-[#DCE8E3]">
                                · {s.meaningId}
                              </span>
                            </div>
                            <div className="text-xs text-[#C7DBD3]">
                              <span className={isMadaniyah ? 'text-[#FCD34D] font-medium' : 'text-[#6EE7B7] font-medium'}>
                                {s.revelationType}
                              </span>{' '}
                              · {s.verseCount} ayat · Juz {s.juzStart}
                              {s.juzEnd !== s.juzStart ? `–${s.juzEnd}` : ''} · Mushaf #{s.number}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`font-arabic-standard text-xl shrink-0 ${
                            isMadaniyah ? 'text-[#F5DFB3]' : 'text-[#DFB76E]'
                          }`}
                        >
                          {s.nameArabic}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Methodology Explanation Modal */}
      {activeMethodologyModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#042820] border border-[#C7A56B]/40 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
                  Transparansi Data &amp; Metodologi
                </p>
                <h4 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white mt-1">
                  {activeMethodologyModal.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveMethodologyModal(null)}
                className="p-2 rounded-lg text-[#5A6B63] hover:bg-[#F2EDE1] dark:hover:bg-[#022C22] cursor-pointer"
                aria-label="Tutup penjelasan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="font-mono-data text-3xl font-semibold text-[#063D30] dark:text-[#C7A56B]">
              {activeMethodologyModal.value}
            </div>
            <p className="text-sm text-[#2A3B34] dark:text-[#DCE5E0] leading-relaxed">
              {activeMethodologyModal.explanation}
            </p>
            <div className="pt-3 border-t border-[#EAE4D7] dark:border-[#124538] text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
              Sumber Rujukan: {activeMethodologyModal.source}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
