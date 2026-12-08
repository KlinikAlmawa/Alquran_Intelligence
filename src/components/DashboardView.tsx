import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Info, Search, X } from 'lucide-react';
import { OverviewData, SurahSummary, WorkspaceTab } from '../types/quran';
import { RubElHizbMark } from './IslamicOrnament';

interface DashboardViewProps {
  overview: OverviewData;
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string; query?: string }) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ overview, onNavigate }) => {
  const [searchInput, setSearchInput] = useState('');
  const [chartSort, setChartSort] = useState<'mushaf' | 'revelation'>('mushaf');
  const [listOrder, setListOrder] = useState<'mushaf' | 'revelation'>('mushaf');
  const [activeMethodologyModal, setActiveMethodologyModal] = useState<{
    title: string;
    value: string;
    explanation: string;
    source: string;
  } | null>(null);
  const [hoveredSurah, setHoveredSurah] = useState<SurahSummary | null>(null);

  const { stats, methodology, juzDistribution, surahsSummary } = overview;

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

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    if (/^\d{1,3}:\d{1,3}$/.test(searchInput.trim())) {
      onNavigate('verse', { verseKey: searchInput.trim() });
    } else {
      onNavigate('statistics', { query: searchInput.trim() });
    }
  };

  const makkiyahPct = ((stats.makkiyahSurahCount / stats.totalSurahs) * 100).toFixed(1);
  const madaniyahPct = ((stats.madaniyahSurahCount / stats.totalSurahs) * 100).toFixed(1);

  return (
    <div className="space-y-12">
      {/* Hero Section: Two-Column Museum Editorial Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 min-w-0 flex flex-col justify-between bg-[#063D30] text-[#F8F5EC] rounded-2xl p-8 lg:p-10 border border-[#C7A56B]/30 relative overflow-hidden">
          <div className="space-y-5 relative z-10 min-w-0">
            <div className="flex items-center gap-3 text-xs tracking-widest uppercase text-[#C7A56B] min-w-0">
              <RubElHizbMark className="w-5 h-5 text-[#C7A56B] shrink-0" />
              <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden flex-1 min-w-0">
                <div className="dashboard-marquee-track dashboard-marquee-track-slow whitespace-nowrap">
                  <span className="inline-flex items-center gap-5 pr-5">
                    <span>Islamic Knowledge × Digital Research Library</span>
                    <span aria-hidden="true" className="text-[10px] text-[#E5C384]">✦</span>
                    <span>Mushaf Utsmani Tanzil 1.1</span>
                    <span aria-hidden="true" className="text-[10px] text-[#E5C384]">✦</span>
                    <span>Enam Kitab Tafsir Mu&apos;tabar</span>
                    <span aria-hidden="true" className="text-[10px] text-[#E5C384]">✦</span>
                  </span>
                  <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                    <span>Islamic Knowledge × Digital Research Library</span>
                    <span className="text-[10px] text-[#E5C384]">✦</span>
                    <span>Mushaf Utsmani Tanzil 1.1</span>
                    <span className="text-[10px] text-[#E5C384]">✦</span>
                    <span>Enam Kitab Tafsir Mu&apos;tabar</span>
                    <span className="text-[10px] text-[#E5C384]">✦</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0 py-1">
              <h1 className="dashboard-marquee-track font-display text-4xl lg:text-5xl font-semibold leading-[1.16] tracking-tight text-white whitespace-nowrap">
                <span className="inline-flex items-center gap-8 pr-8">
                  <span>Explore Every Verse. Understand Every Revelation.</span>
                  <span aria-hidden="true" className="text-2xl text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-8 pr-8">
                  <span>Explore Every Verse. Understand Every Revelation.</span>
                  <span className="text-2xl text-[#C7A56B]">✦</span>
                </span>
              </h1>
            </div>

            <p className="text-sm lg:text-base text-[#E4DFD3] leading-relaxed max-w-xl">
              Perpustakaan riset digital Al-Qur&apos;an yang menyatukan mushaf terverifikasi, bedah
              morfologi kata Arab, komparasi enam kitab tafsir mu&apos;tabar, asbabun nuzul bersanad,
              sejarah pewahyuan, dan peta korelasi munasabah antarayat.
            </p>

            <form onSubmit={handleQuickSearch} className="pt-2">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#C7A56B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari kata Arab/Indonesia, tema, atau lompat ke ayat (mis. 2:255)..."
                    className="w-full pl-10 pr-4 py-3 rounded-lg bg-[#022C22] border border-[#C7A56B]/35 text-sm text-white placeholder:text-[#A3B8B0] focus:outline-none focus:border-[#C7A56B]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-3 rounded-lg bg-[#C7A56B] text-[#022C22] font-semibold text-sm hover:bg-[#D4B680] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Telusuri Korpus
                </button>
              </div>
            </form>
          </div>

          <div className="pt-8 mt-8 border-t border-[#C7A56B]/25 flex flex-wrap items-center gap-4 relative z-10">
            <button
              onClick={() => onNavigate('verse', { verseKey: '1:1' })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#063D30] text-sm font-semibold hover:bg-[#F8F5EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Buka Bedah Ayat</span>
            </button>
            <button
              onClick={() => onNavigate('surahs')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#C7A56B]/50 text-[#F8F5EC] text-sm font-medium hover:bg-[#022C22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#C7A56B]" />
              <span>Jelajahi 114 Surah</span>
            </button>
            <button
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1.5 text-sm text-[#C7A56B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Linimasa Turunnya Wahyu</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 panel-image-frame relative rounded-2xl overflow-hidden border border-[#C7A56B]/30 bg-[#022C22] min-h-[280px]">
          <img
            src="/src/assets/images/hero_quran_manuscript_1796714798363.jpg"
            alt="Manuskrip iluminasi Al-Qur'an klasik dengan ornamen emas antik di meja perpustakaan"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover panel-image-glide"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/90 via-[#022C22]/25 to-transparent flex flex-col justify-end p-6 min-w-0">
            <p className="text-xs tracking-widest uppercase text-[#C7A56B]">
              Kurasi Mushaf &amp; Manuskrip
            </p>
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0 mt-1">
              <p className="dashboard-marquee-track dashboard-marquee-track-slow font-display text-2xl text-white whitespace-nowrap">
                <span className="inline-flex items-center gap-6 pr-6">
                  <span>6.236 Ayat Terverifikasi · 6 Kitab Tafsir Induk</span>
                  <span aria-hidden="true" className="text-sm text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-6 pr-6">
                  <span>6.236 Ayat Terverifikasi · 6 Kitab Tafsir Induk</span>
                  <span className="text-sm text-[#C7A56B]">✦</span>
                </span>
              </p>
            </div>
            <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden min-w-0 mt-1">
              <p className="dashboard-marquee-track dashboard-marquee-track-grand dashboard-marquee-track-reverse text-xs text-[#DFD8CA] whitespace-nowrap">
                <span className="inline-flex items-center gap-5 pr-5">
                  <span>Dataset Rasm Utsmani Tanzil 1.1 · LPMQ Kemenag RI · API Quran.com v4</span>
                  <span aria-hidden="true" className="text-[10px] text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                  <span>Dataset Rasm Utsmani Tanzil 1.1 · LPMQ Kemenag RI · API Quran.com v4</span>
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
          <div className="dashboard-marquee-track dashboard-marquee-track-grand whitespace-nowrap text-xs sm:text-sm tracking-wide text-[#F5DFB3]">
            <span className="inline-flex items-center gap-6 pr-6">
              <span className="font-display text-base font-semibold text-white">
                {stats.totalSurahs} Surah &amp; {stats.totalVerses.toLocaleString('id-ID')} Ayat Terverifikasi
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span>
                {stats.totalJuz} Juz · {stats.totalHizb} Hizb · {stats.totalRubu} Rubu&apos;
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span>
                {stats.makkiyahSurahCount} Surah Makkiyah &amp; {stats.madaniyahSurahCount} Surah Madaniyah
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span>
                {stats.totalWords.toLocaleString('id-ID')} Token Kata Imla&apos;i · {stats.totalLetters.toLocaleString('id-ID')} Huruf Dasar
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
              <span className="font-display italic text-[#E5DEC9]">
                Tafsir Ibnu Katsir · Ath-Thabari · Al-Qurthubi · Jalalayn · As-Sa&apos;di · Kemenag RI
              </span>
              <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
            </span>
            <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-6 pr-6">
              <span className="font-display text-base font-semibold text-white">
                {stats.totalSurahs} Surah &amp; {stats.totalVerses.toLocaleString('id-ID')} Ayat Terverifikasi
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span>
                {stats.totalJuz} Juz · {stats.totalHizb} Hizb · {stats.totalRubu} Rubu&apos;
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span>
                {stats.makkiyahSurahCount} Surah Makkiyah &amp; {stats.madaniyahSurahCount} Surah Madaniyah
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span>
                {stats.totalWords.toLocaleString('id-ID')} Token Kata Imla&apos;i · {stats.totalLetters.toLocaleString('id-ID')} Huruf Dasar
              </span>
              <span className="text-[#C7A56B]">✦</span>
              <span className="font-display italic text-[#E5DEC9]">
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
          <div>
            <h2 className="font-display text-2xl lg:text-3xl font-semibold text-[#063D30] dark:text-[#F8F5EC]">
              Statistik Struktural Al-Qur&apos;an
            </h2>
            <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD]">
              Klik setiap metrik untuk meninjau metode penghitungan, variasi riwayat qira&apos;at, dan sumber dataset.
            </p>
          </div>
          <span className="text-xs font-mono-data text-[#7A6438] dark:text-[#C7A56B]">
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

      {/* Peta Struktur 114 Surah & Grafik Panjang Surah */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Peta Struktur Al-Qur'an (114 Surah Matrix) */}
        <div className="lg:col-span-6 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
                Peta Struktur 114 Surah
              </h3>
              <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3]">
                Klik kotak surah mana saja untuk membuka detail dan seluruh ayatnya.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4A5D55] dark:text-[#C5D1CC]">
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

        {/* Grafik Jumlah Ayat per Surah & Komposisi Makkiyah/Madaniyah */}
        <div className="lg:col-span-6 bg-[#1C2747] dark:bg-[#131C36] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-2xl font-semibold text-white">
                  Grafik Panjang Surah (Jumlah Ayat)
                </h3>
                <p className="text-xs text-[#CBD5EE]">
                  Perbandingan 114 surah berdasarkan urutan mushaf atau urutan turunnya wahyu.
                </p>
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
            </div>

            <div className="h-44 flex items-end gap-[2px] pt-4 pb-2 px-2.5 rounded-xl bg-[#0F172E]/85 border border-[#C7A56B]/20">
              {sortedChartSurahs.map((s) => {
                const heightPct = Math.max((s.verseCount / maxVerseInSurah) * 100, 3);
                const isMadaniyah = s.revelationType === 'Madaniyah';
                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                    title={`${s.number}. ${s.nameLatin}: ${s.verseCount} ayat (${s.revelationType})`}
                    className="flex-1 h-full flex items-end group cursor-pointer"
                  >
                    <span
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-sm transition-all opacity-90 group-hover:opacity-100 ${
                        isMadaniyah
                          ? 'bg-gradient-to-t from-[#C7A56B] to-[#F3D18E]'
                          : 'bg-gradient-to-t from-[#249E78] to-[#5AE2BA]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <div className="flex justify-between text-[11px] font-mono-data text-[#CBD5EE] mt-2">
              <span>{chartSort === 'mushaf' ? 'Surah 1 (Al-Fatihah)' : 'Wahyu #1 (Al-\'Alaq)'}</span>
              <span className="text-[#F5DFB3]">Puncak: Al-Baqarah (286 ayat)</span>
              <span>{chartSort === 'mushaf' ? 'Surah 114 (An-Nas)' : 'Wahyu #114 (An-Nashr)'}</span>
            </div>
          </div>

          {/* Makkiyah vs Madaniyah Ratio Bar */}
          <div className="mt-6 pt-5 border-t border-[#C7A56B]/25">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#F5DFB3]">
                Komposisi Surah Makkiyah vs Madaniyah
              </span>
              <span className="font-mono-data text-[#E2E8F8]">
                {makkiyahPct}% Makkiyah · {madaniyahPct}% Madaniyah
              </span>
            </div>
            <div className="h-3 w-full rounded-full overflow-hidden flex bg-[#0F172E]">
              <div
                style={{ width: `${makkiyahPct}%` }}
                className="bg-gradient-to-r from-[#249E78] to-[#5AE2BA] h-full"
                title={`Makkiyah: ${stats.makkiyahSurahCount} surah (${stats.makkiyahVerseCount} ayat)`}
              />
              <div
                style={{ width: `${madaniyahPct}%` }}
                className="bg-gradient-to-r from-[#C7A56B] to-[#F3D18E] h-full"
                title={`Madaniyah: ${stats.madaniyahSurahCount} surah (${stats.madaniyahVerseCount} ayat)`}
              />
            </div>
            <div className="flex justify-between text-xs text-[#CBD5EE] mt-2">
              <span>{stats.makkiyahSurahCount} Surah · {stats.makkiyahVerseCount.toLocaleString('id-ID')} Ayat</span>
              <span>{stats.madaniyahSurahCount} Surah · {stats.madaniyahVerseCount.toLocaleString('id-ID')} Ayat</span>
            </div>
          </div>
        </div>
      </section>

      {/* Distribusi 30 Juz & Dual Daftar Surah (Urutan Mushaf vs Urutan Wahyu) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Juz Distribution */}
        <div className="lg:col-span-5 bg-[#0D3B46] dark:bg-[#062E38] border border-[#C7A56B]/45 text-[#F8F5EC] rounded-2xl p-6">
          <h3 className="font-display text-2xl font-semibold text-white">
            Distribusi Ayat per 30 Juz
          </h3>
          <p className="text-xs text-[#CBE0E4] mb-5">
            Jumlah ayat bervariasi tiap juz karena panjang ayat berbeda (Juz 30 memuat 564 ayat pendek).
          </p>

          <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-2">
            {juzDistribution.map((j, idx) => {
              const pct = (j.verseCount / maxJuzVerses) * 100;
              const juzColors = [
                'bg-[#DFB76E]', // Antique Gold
                'bg-[#3EC495]', // Malachite Emerald
                'bg-[#5FAEEB]', // Sky Lapis
                'bg-[#E6926C]', // Warm Terracotta
                'bg-[#C98ED8]', // Royal Orchid
                'bg-[#4AD1C7]', // Turquoise
              ];
              const barColor = juzColors[idx % juzColors.length];
              return (
                <div
                  key={j.juzNumber}
                  className="grid grid-cols-12 items-center gap-2 text-xs px-1.5 py-0.5 rounded-md hover:bg-white/10 transition-colors"
                >
                  <span className="col-span-2 font-mono-data font-medium text-[#F5DFB3]">
                    Juz {j.juzNumber}
                  </span>
                  <div className="col-span-7 h-2.5 rounded-full bg-[#062229] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full ${barColor}`}
                    />
                  </div>
                  <span className="col-span-3 text-right font-mono-data text-[#E4F0F2]">
                    {j.verseCount} ayat
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dual List: Urutan Mushaf vs Urutan Wahyu */}
        <div className="lg:col-span-7 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-white">
                Indeks Surah: Mushaf vs Turunnya Wahyu
              </h3>
              <p className="text-xs text-[#CFE0D9]">
                Urutan wahyu merujuk daftar masyhur Ibnu Abbas &amp; Jabir bin Zaid dalam Al-Itqan.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#02241C] border border-[#C7A56B]/30 rounded-lg">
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

          <div className="max-h-[360px] overflow-y-auto space-y-1.5 pr-1">
            {(listOrder === 'mushaf'
              ? surahsSummary
              : [...surahsSummary].sort(
                  (a, b) => (a.revelationOrder ?? 999) - (b.revelationOrder ?? 999)
                )
            ).map((s) => {
              const isMadaniyah = s.revelationType === 'Madaniyah';
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                  className={`w-full py-2.5 px-3.5 rounded-xl border flex items-center justify-between gap-4 transition-colors text-left cursor-pointer ${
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
