import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpDown, Search } from 'lucide-react';
import { SurahSummary, WorkspaceTab } from '../types/quran';
import { AyahRosette } from './IslamicOrnament';

interface SurahExplorerViewProps {
  surahs: SurahSummary[];
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

export const SurahExplorerView: React.FC<SurahExplorerViewProps> = ({ surahs, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'mushaf' | 'revelation' | 'alpha' | 'verses_desc' | 'verses_asc'>('mushaf');
  const [filterType, setFilterType] = useState<'all' | 'Makkiyah' | 'Madaniyah'>('all');
  const [filterJuz, setFilterJuz] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'marquee' | 'grid'>('marquee');
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number | null>(null);
  const [clickedSurahNumbers, setClickedSurahNumbers] = useState<Set<number>>(() => new Set());

  const filteredSurahs = useMemo(() => {
    let list = [...surahs];
    if (filterType !== 'all') {
      list = list.filter((s) => s.revelationType === filterType);
    }
    if (filterJuz !== 'all') {
      const j = Number(filterJuz);
      list = list.filter((s) => j >= s.juzStart && j <= s.juzEnd);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.nameLatin.toLowerCase().includes(q) ||
          s.meaningId.toLowerCase().includes(q) ||
          s.nameArabic.includes(query.trim()) ||
          String(s.number) === q
      );
    }

    if (sortBy === 'revelation') {
      list.sort((a, b) => (a.revelationOrder ?? 999) - (b.revelationOrder ?? 999));
    } else if (sortBy === 'alpha') {
      list.sort((a, b) => a.nameLatin.localeCompare(b.nameLatin));
    } else if (sortBy === 'verses_desc') {
      list.sort((a, b) => b.verseCount - a.verseCount);
    } else if (sortBy === 'verses_asc') {
      list.sort((a, b) => a.verseCount - b.verseCount);
    } else {
      list.sort((a, b) => a.number - b.number);
    }
    return list;
  }, [surahs, query, sortBy, filterType, filterJuz]);

  // Split filtered surahs into 4 balanced rows (covering panels 1–114 seamlessly)
  const marqueeRows = useMemo(() => {
    if (filteredSurahs.length === 0) return [];
    const rowCount = Math.min(4, Math.max(1, Math.ceil(filteredSurahs.length / 4)));
    const chunkSize = Math.ceil(filteredSurahs.length / rowCount);
    const rows: SurahSummary[][] = [];
    for (let i = 0; i < filteredSurahs.length; i += chunkSize) {
      rows.push(filteredSurahs.slice(i, i + chunkSize));
    }
    return rows;
  }, [filteredSurahs]);

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.number === selectedSurahNumber) || null,
    [surahs, selectedSurahNumber]
  );

  const handleSurahCardClick = (surahNumber: number) => {
    if (selectedSurahNumber === surahNumber) {
      onNavigate('surah-detail', { surahId: surahNumber });
      return;
    }
    setSelectedSurahNumber(surahNumber);
    setClickedSurahNumbers((prev) => {
      const next = new Set(prev);
      next.add(surahNumber);
      return next;
    });
  };

  const renderSurahCard = (s: SurahSummary, isMarqueeCard: boolean, isClone = false) => {
    const isSelected = selectedSurahNumber === s.number;
    const wasClicked = clickedSurahNumbers.has(s.number);

    const cardSurfaceClass = isSelected
      ? 'bg-[#063D30] dark:bg-[#C7A56B] border-[#C7A56B] dark:border-[#F8F5EC] text-white dark:text-[#022C22] shadow-md'
      : wasClicked
        ? 'bg-[#FBF3E0] dark:bg-[#0B3C30] border-[#C7A56B] dark:border-[#C7A56B]/75 text-[#14241E] dark:text-white'
        : 'bg-white dark:bg-[#042820] border-[#D8D0C0] dark:border-[#124538] hover:border-[#C7A56B]';

    const titleClass = isSelected
      ? 'text-white dark:text-[#022C22]'
      : 'text-[#063D30] dark:text-white group-hover:text-[#967336] dark:group-hover:text-[#C7A56B]';

    const subtitleClass = isSelected
      ? 'text-[#DFD8CA] dark:text-[#143D32]'
      : 'text-[#5A6B63] dark:text-[#A9BBB3]';

    const arabicClass = isSelected
      ? 'text-[#C7A56B] dark:text-[#022C22]'
      : 'text-[#063D30] dark:text-[#C7A56B]';

    const footerDividerClass = isSelected
      ? 'border-[#C7A56B]/40 dark:border-[#022C22]/25 text-[#E4DFD3] dark:text-[#022C22]'
      : 'border-[#EAE4D7] dark:border-[#124538] text-[#5A6B63] dark:text-[#A9BBB3]';

    return (
      <button
        key={`${s.number}${isClone ? '-clone' : ''}`}
        type="button"
        tabIndex={isClone ? -1 : undefined}
        onClick={() => handleSurahCardClick(s.number)}
        className={`text-left p-5 rounded-xl border transition-colors duration-300 flex flex-col justify-between gap-4 cursor-pointer group ${
          isMarqueeCard ? 'w-[310px] sm:w-[340px] shrink-0' : 'w-full'
        } ${cardSurfaceClass}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AyahRosette number={s.number} active={isSelected} />
            <div className="min-w-0">
              <h2 className={`font-display text-xl font-semibold truncate transition-colors duration-300 ${titleClass}`}>
                {s.nameLatin}
              </h2>
              <p className={`text-xs truncate transition-colors duration-300 ${subtitleClass}`}>
                {s.meaningId}
              </p>
            </div>
          </div>
          <span className={`font-arabic-standard text-2xl shrink-0 transition-colors duration-300 ${arabicClass}`}>
            {s.nameArabic}
          </span>
        </div>

        <div className={`pt-3 border-t flex items-center justify-between gap-2 text-xs transition-colors duration-300 ${footerDividerClass}`}>
          <span className="truncate">
            {s.revelationType} · Wahyu #{s.revelationOrder ?? '-'}
          </span>
          {isSelected ? (
            <span className="font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[#C7A56B] dark:text-[#022C22]">
              <span>Buka Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          ) : (
            <span className="font-mono-data whitespace-nowrap shrink-0">
              {s.verseCount} ayat · {s.wordCount.toLocaleString('id-ID')} kata · Hal. {s.pageStart}
            </span>
          )}
        </div>
      </button>
    );
  };

  const useMarqueeLayout = viewMode === 'marquee' && filteredSurahs.length >= 8;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#D8D0C0] dark:border-[#124538] pb-6">
        <p className="text-xs tracking-widest uppercase text-[#7A6438] dark:text-[#C7A56B]">
          Basis Data Lengkap Mushaf
        </p>
        <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#063D30] dark:text-white mt-1">
          Direktori Lengkap 114 Surah Al-Qur&apos;an
        </h1>
        <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD] mt-2 max-w-2xl">
          Telusuri seluruh 114 surah berdasarkan urutan mushaf, kronologi turunnya wahyu, daftar alfabetis,
          jumlah ayat, klasifikasi Makkiyah/Madaniyah, atau cakupan Juz 1–30.
        </p>
      </div>

      {/* Filter & Sort Bar */}
      <div className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-xl p-4 flex flex-col xl:flex-row gap-4 items-stretch xl:items-center justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#7A6438] dark:text-[#C7A56B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama Latin, Arab, arti surah, atau nomor (1–114)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-sm text-[#14241E] dark:text-white focus:outline-none focus:border-[#C7A56B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Revelation Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#F2EDE1] dark:bg-[#022C22] rounded-lg">
            {(['all', 'Makkiyah', 'Madaniyah'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterType === t
                    ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                    : 'text-[#5A6B63] dark:text-[#A9BBB3]'
                }`}
              >
                {t === 'all' ? 'Semua (114)' : t}
              </button>
            ))}
          </div>

          {/* Juz Filter */}
          <select
            value={filterJuz}
            onChange={(e) => setFilterJuz(e.target.value)}
            aria-label="Filter berdasarkan Juz"
            className="px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white focus:outline-none focus:border-[#C7A56B]"
          >
            <option value="all">Semua Juz (1–30)</option>
            {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
              <option key={j} value={String(j)}>
                Juz {j}
              </option>
            ))}
          </select>

          {/* Sort Mode */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#7A6438] dark:text-[#C7A56B]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Urutkan surah"
              className="px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#022C22] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#14241E] dark:text-white focus:outline-none focus:border-[#C7A56B]"
            >
              <option value="mushaf">Urutan Mushaf (1–114)</option>
              <option value="revelation">Urutan Turunnya Wahyu</option>
              <option value="alpha">Alfabetis (A–Z)</option>
              <option value="verses_desc">Jumlah Ayat Terbanyak</option>
              <option value="verses_asc">Jumlah Ayat Tersedikit</option>
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 p-1 bg-[#F2EDE1] dark:bg-[#022C22] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('marquee')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'marquee'
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
              }`}
            >
              Galeri Berjalan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
              }`}
            >
              Grid Statis
            </button>
          </div>
        </div>
      </div>

      {/* Results Summary & Selected Surah Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-mono-data text-[#5A6B63] dark:text-[#A9BBB3]">
          Menampilkan {filteredSurahs.length} dari {surahs.length} surah
          {useMarqueeLayout ? ' · Arahkan kursor untuk menjeda baris · Klik panel untuk memilih' : ''}
        </div>

        {selectedSurah && (
          <div className="flex items-center gap-3 text-xs bg-[#063D30] dark:bg-[#C7A56B] text-white dark:text-[#022C22] px-4 py-2 rounded-lg">
            <span className="font-medium">
              Panel Terpilih: #{selectedSurah.number} {selectedSurah.nameLatin} ({selectedSurah.verseCount} ayat)
            </span>
            <button
              type="button"
              onClick={() => onNavigate('surah-detail', { surahId: selectedSurah.number })}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Buka Halaman Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 114 Surah Panels */}
      {filteredSurahs.length === 0 ? (
        <div className="p-10 text-center bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-xl">
          <p className="text-sm text-[#5A6B63] dark:text-[#A9BBB3]">
            Tidak ada surah yang sesuai dengan filter pencarian Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilterType('all');
              setFilterJuz('all');
            }}
            className="mt-3 px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-medium cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : useMarqueeLayout ? (
        <div className="space-y-4">
          {marqueeRows.map((rowSurahs, rowIdx) => {
            const firstNum = rowSurahs[0]?.number ?? 1;
            const lastNum = rowSurahs[rowSurahs.length - 1]?.number ?? 114;
            const durationSec = Math.max(42, rowSurahs.length * 14);
            const isReverse = rowIdx % 2 === 1;

            return (
              <div key={`row-${rowIdx}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#6B7A73] dark:text-[#9CB0A7] px-1">
                  <span>
                    Baris {rowIdx + 1} · {rowSurahs.length} Panel Surah (#{firstNum}–#{lastNum})
                  </span>
                  <span className="font-mono-data">
                    {isReverse ? 'Mengalir ke Kanan →' : '← Mengalir ke Kiri'}
                  </span>
                </div>
                <div className="surah-marquee-row py-1">
                  <div
                    className={`surah-marquee-track ${isReverse ? 'surah-marquee-track-reverse' : ''}`}
                    style={{ animationDuration: `${durationSec}s` }}
                  >
                    <div className="flex items-stretch gap-4 pr-4">
                      {rowSurahs.map((s) => renderSurahCard(s, true, false))}
                    </div>
                    <div
                      aria-hidden="true"
                      className="surah-marquee-clone flex items-stretch gap-4 pr-4"
                    >
                      {rowSurahs.map((s) => renderSurahCard(s, true, true))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSurahs.map((s) => renderSurahCard(s, false, false))}
        </div>
      )}
    </div>
  );
};
