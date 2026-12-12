import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpDown, BookOpen, Maximize2, Search, X } from 'lucide-react';
import { SurahSummary, VerseRecord, WorkspaceTab } from '../types/quran';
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
  const [isSurahPopupOpen, setIsSurahPopupOpen] = useState(false);

  const [popupDetailSurah, setPopupDetailSurah] = useState<SurahSummary | null>(null);
  const [popupVerses, setPopupVerses] = useState<VerseRecord[]>([]);
  const [popupLoading, setPopupLoading] = useState(false);
  const [popupError, setPopupError] = useState<string | null>(null);
  const [popupReloadTick, setPopupReloadTick] = useState(0);
  const popupBodyRef = useRef<HTMLDivElement | null>(null);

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

  // Split filtered surahs into balanced vertical columns (all gliding upward slowly & elegantly)
  const marqueeColumns = useMemo(() => {
    if (filteredSurahs.length === 0) return [];
    const colCount = filteredSurahs.length >= 18 ? 3 : filteredSurahs.length >= 10 ? 2 : 1;
    const chunkSize = Math.ceil(filteredSurahs.length / colCount);
    const cols: SurahSummary[][] = [];
    for (let i = 0; i < filteredSurahs.length; i += chunkSize) {
      cols.push(filteredSurahs.slice(i, i + chunkSize));
    }
    return cols;
  }, [filteredSurahs]);

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.number === selectedSurahNumber) || null,
    [surahs, selectedSurahNumber]
  );

  const selectedSurahIndex = useMemo(
    () => (selectedSurah ? filteredSurahs.findIndex((s) => s.number === selectedSurah.number) : -1),
    [filteredSurahs, selectedSurah]
  );

  const prevPopupSurah = selectedSurahIndex > 0 ? filteredSurahs[selectedSurahIndex - 1] : null;
  const nextPopupSurah =
    selectedSurahIndex >= 0 && selectedSurahIndex < filteredSurahs.length - 1
      ? filteredSurahs[selectedSurahIndex + 1]
      : null;

  useEffect(() => {
    if (!isSurahPopupOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSurahPopupOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSurahPopupOpen]);

  useEffect(() => {
    if (isSurahPopupOpen && popupBodyRef.current) {
      popupBodyRef.current.scrollTop = 0;
    }
  }, [isSurahPopupOpen, selectedSurahNumber]);

  useEffect(() => {
    if (!isSurahPopupOpen || !selectedSurahNumber) return;
    const controller = new AbortController();
    setPopupLoading(true);
    setPopupError(null);
    setPopupDetailSurah(null);
    setPopupVerses([]);

    fetch(`/api/surahs/${selectedSurahNumber}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error((body && body.error) || 'Gagal memuat detail dan penjelasan surah.');
        }
        return body;
      })
      .then((data) => {
        setPopupDetailSurah(data.surah || null);
        setPopupVerses(data.verses || []);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setPopupError(err.message || 'Gagal memuat penjelasan surah.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPopupLoading(false);
        }
      });

    return () => controller.abort();
  }, [isSurahPopupOpen, selectedSurahNumber, popupReloadTick]);

  const handleSurahCardClick = (surahNumber: number) => {
    setSelectedSurahNumber(surahNumber);
    setClickedSurahNumbers((prev) => {
      const next = new Set(prev);
      next.add(surahNumber);
      return next;
    });
    setIsSurahPopupOpen(true);
  };

  const MAKKIYAH_PANEL_THEME = {
    surface: 'bg-[#063D30] dark:bg-[#084C3C] border-[#C7A56B]/50 hover:border-[#F5DFB3]',
    subtitle: 'text-[#D0DFD9]',
    arabic: 'text-[#E5C384]',
    divider: 'border-[#C7A56B]/30 text-[#D7E4DF]',
  };

  const MADANIYAH_PANEL_THEME = {
    surface: 'bg-[#143658] dark:bg-[#19426B] border-[#78A6D8]/50 hover:border-[#A4C7EE]',
    subtitle: 'text-[#CCE0F5]',
    arabic: 'text-[#F0D39A]',
    divider: 'border-[#78A6D8]/30 text-[#D5E6F7]',
  };

  const renderSurahCard = (s: SurahSummary, isVerticalCard: boolean, isClone = false) => {
    const isSelected = selectedSurahNumber === s.number;
    const wasClicked = clickedSurahNumbers.has(s.number);
    const isMakkiyah = s.revelationType.trim().toLowerCase() === 'makkiyah';
    const panelTheme = isMakkiyah ? MAKKIYAH_PANEL_THEME : MADANIYAH_PANEL_THEME;

    const cardSurfaceClass = isSelected
      ? 'bg-[#C7A56B] dark:bg-[#DFB76E] border-[#022C22] dark:border-white text-[#022C22] shadow-lg'
      : wasClicked
        ? `${panelTheme.surface} ring-1 ring-[#E5C384]/60 text-white`
        : `${panelTheme.surface} text-white`;

    const titleClass = isSelected
      ? 'text-[#022C22]'
      : 'text-white group-hover:text-[#F5DFB3]';

    const subtitleClass = isSelected
      ? 'text-[#143D32]'
      : panelTheme.subtitle;

    const arabicClass = isSelected
      ? 'text-[#022C22]'
      : panelTheme.arabic;

    const footerDividerClass = isSelected
      ? 'border-[#022C22]/25 text-[#022C22]'
      : panelTheme.divider;

    const rosetteVariant = isSelected ? 'active' : 'jewel';

    return (
      <button
        key={`${s.number}${isClone ? '-clone' : ''}`}
        type="button"
        tabIndex={isClone ? -1 : undefined}
        onClick={() => handleSurahCardClick(s.number)}
        className={`w-full text-left p-5 rounded-xl border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between gap-4 cursor-pointer group ${
          isVerticalCard ? 'shrink-0' : ''
        } ${cardSurfaceClass}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AyahRosette number={s.number} variant={rosetteVariant} />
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
            <span className="font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[#022C22]">
              <span>Lihat Pop-Up</span>
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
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

  const useMarqueeLayout = viewMode === 'marquee' && filteredSurahs.length >= 6;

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
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-mono-data text-[#5A6B63] dark:text-[#A9BBB3]">
          <span className="inline-flex items-center gap-4 whitespace-nowrap shrink-0 font-sans">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#063D30] dark:bg-[#084C3C] border border-[#C7A56B]/80 inline-block" aria-hidden="true" />
              <span>Makkiyah (86)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#143658] dark:bg-[#19426B] border border-[#78A6D8]/80 inline-block" aria-hidden="true" />
              <span>Madaniyah (28)</span>
            </span>
          </span>
        </div>

        {selectedSurah && (
          <div className="flex flex-wrap items-center gap-3 text-xs bg-[#063D30] dark:bg-[#C7A56B] text-white dark:text-[#022C22] px-4 py-2 rounded-lg">
            <span className="font-medium">
              Panel Terpilih: #{selectedSurah.number} {selectedSurah.nameLatin} ({selectedSurah.verseCount} ayat)
            </span>
            <button
              type="button"
              onClick={() => setIsSurahPopupOpen(true)}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Buka Pop-Up</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('surah-detail', { surahId: selectedSurah.number })}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Halaman Penuh</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
        <div
          className={`grid gap-5 ${
            marqueeColumns.length === 3
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
              : marqueeColumns.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 max-w-xl mx-auto'
          }`}
        >
          {marqueeColumns.map((colSurahs, colIdx) => {
            const firstNum = colSurahs[0]?.number ?? 1;
            const lastNum = colSurahs[colSurahs.length - 1]?.number ?? 114;
            const durationSec = Math.max(72, Math.round(colSurahs.length * 4.8)) + colIdx * 6;

            return (
              <div key={`col-${colIdx}`} className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6B7A73] dark:text-[#9CB0A7] px-1">
                  <span>
                    Kolom {colIdx + 1} · {colSurahs.length} Surah (#{firstNum}–#{lastNum})
                  </span>
                  <span className="font-mono-data">Mengalir ke Atas ↑</span>
                </div>
                <div
                  className={`surah-vertical-col h-[580px] sm:h-[660px] rounded-2xl border border-[#D8D0C0]/70 dark:border-[#124538] bg-[#F3EEE3]/55 dark:bg-[#022119]/60 px-3 py-2 ${
                    isSurahPopupOpen ? 'surah-vertical-paused' : ''
                  }`}
                >
                  <div
                    className="surah-vertical-track"
                    style={{ animationDuration: `${durationSec}s` }}
                  >
                    <div className="flex flex-col gap-3.5 pb-3.5">
                      {colSurahs.map((s) => renderSurahCard(s, true, false))}
                    </div>
                    <div
                      aria-hidden="true"
                      className="surah-vertical-clone flex flex-col gap-3.5 pb-3.5"
                    >
                      {colSurahs.map((s) => renderSurahCard(s, true, true))}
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

      {/* Foreground Pop-Up Detail Surah */}
      {isSurahPopupOpen && selectedSurah && (
        <div
          className="fixed inset-0 z-50 bg-[#021C16]/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={() => setIsSurahPopupOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="surah-popup-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="surah-popup-enter w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden bg-[#FBF9F5] dark:bg-[#03261E] border border-[#C7A56B]/60 shadow-2xl"
          >
            {/* Modal Header */}
            {(() => {
              const activeSurah = popupDetailSurah || selectedSurah;
              const isMakkiyah = activeSurah.revelationType.trim().toLowerCase() === 'makkiyah';
              return (
                <div
                  className={`${
                    isMakkiyah ? 'bg-[#063D30] dark:bg-[#042E24]' : 'bg-[#143658] dark:bg-[#102B47]'
                  } text-[#F8F5EC] border-b border-[#C7A56B]/40 px-6 py-5 flex items-start justify-between gap-4 shrink-0`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5C384]">
                      <span className="font-mono-data tabular-nums uppercase tracking-widest">
                        Surah ke-{activeSurah.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeSurah.revelationType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data tabular-nums">
                        Urutan Wahyu #{activeSurah.revelationOrder ?? '-'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <h2
                        id="surah-popup-title"
                        className="font-display text-2xl sm:text-3xl font-semibold text-white"
                      >
                        {activeSurah.nameLatin}
                      </h2>
                      <span className="font-arabic-standard text-2xl sm:text-3xl text-[#E5C384]">
                        {activeSurah.nameArabic}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#DFD8CA]">
                      Arti Nama: {activeSurah.meaningId}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsSurahPopupOpen(false)}
                    aria-label="Tutup pop-up surah"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/25 hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Tutup</span>
                  </button>
                </div>
              );
            })()}

            {/* Modal Body */}
            <div ref={popupBodyRef} className="flex-1 overflow-y-auto p-6 space-y-6">
              {(() => {
                const activeSurah = popupDetailSurah || selectedSurah;
                const previewVerses = popupVerses.slice(0, 4);

                return (
                  <>
                    {/* Key Statistics Grid */}
                    <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538]">
                        <dt className="text-[#5A6B63] dark:text-[#A9BBB3]">Jumlah Ayat</dt>
                        <dd className="font-mono-data tabular-nums text-lg font-semibold text-[#063D30] dark:text-white mt-0.5">
                          {activeSurah.verseCount}
                        </dd>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538]">
                        <dt className="text-[#5A6B63] dark:text-[#A9BBB3]">Jumlah Kata</dt>
                        <dd className="font-mono-data tabular-nums text-lg font-semibold text-[#063D30] dark:text-white mt-0.5">
                          {activeSurah.wordCount.toLocaleString('id-ID')}
                        </dd>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538]">
                        <dt className="text-[#5A6B63] dark:text-[#A9BBB3]">Jumlah Huruf</dt>
                        <dd className="font-mono-data tabular-nums text-lg font-semibold text-[#063D30] dark:text-white mt-0.5">
                          {activeSurah.letterCount.toLocaleString('id-ID')}
                        </dd>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538]">
                        <dt className="text-[#5A6B63] dark:text-[#A9BBB3]">Cakupan Juz</dt>
                        <dd className="font-mono-data tabular-nums text-lg font-semibold text-[#063D30] dark:text-white mt-0.5">
                          {activeSurah.juzStart === activeSurah.juzEnd
                            ? `Juz ${activeSurah.juzStart}`
                            : `${activeSurah.juzStart}–${activeSurah.juzEnd}`}
                        </dd>
                      </div>
                      <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538]">
                        <dt className="text-[#5A6B63] dark:text-[#A9BBB3]">Hal. Madinah</dt>
                        <dd className="font-mono-data tabular-nums text-lg font-semibold text-[#063D30] dark:text-white mt-0.5">
                          {activeSurah.pageStart === activeSurah.pageEnd
                            ? activeSurah.pageStart
                            : `${activeSurah.pageStart}–${activeSurah.pageEnd}`}
                        </dd>
                      </div>
                    </dl>

                    {popupLoading ? (
                      <div className="py-8 text-center space-y-3" role="status" aria-live="polite">
                        <div className="w-8 h-8 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin mx-auto" />
                        <p className="text-xs text-[#4A5D55] dark:text-[#B5C4BD]">
                          Memuat rincian tafsir tematik, munasabah, dan ayat pembuka surah...
                        </p>
                      </div>
                    ) : popupError ? (
                      <div className="p-5 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-3">
                        <p className="text-xs text-red-700 dark:text-red-300">{popupError}</p>
                        <button
                          type="button"
                          onClick={() => setPopupReloadTick((t) => t + 1)}
                          className="px-4 py-1.5 rounded-lg bg-[#063D30] text-white text-xs font-semibold cursor-pointer"
                        >
                          Coba Muat Ulang
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Scholarly Summary & Context */}
                        {(activeSurah.revelationContext ||
                          activeSurah.namingBackground ||
                          activeSurah.mainContent ||
                          (activeSurah.mainThemes && activeSurah.mainThemes.length > 0)) && (
                          <div className="rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] p-5 space-y-4">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7A6438] dark:text-[#E5C384]">
                              <BookOpen className="w-4 h-4" aria-hidden="true" />
                              <span>Penjelasan &amp; Konteks Surah</span>
                            </div>

                            {activeSurah.mainContent && (
                              <div className="space-y-1">
                                <h3 className="text-xs font-semibold text-[#063D30] dark:text-[#F5DFB3]">
                                  Kandungan Pokok
                                </h3>
                                <p className="text-sm text-[#14241E] dark:text-[#F2EEE4] leading-relaxed">
                                  {activeSurah.mainContent}
                                </p>
                              </div>
                            )}

                            {activeSurah.revelationContext && (
                              <div className="space-y-1 pt-2 border-t border-[#E6DFD1] dark:border-[#124538]">
                                <h3 className="text-xs font-semibold text-[#063D30] dark:text-[#F5DFB3]">
                                  Konteks Pewahyuan
                                </h3>
                                <p className="text-xs sm:text-sm text-[#354841] dark:text-[#DCE6E1] leading-relaxed">
                                  {activeSurah.revelationContext}
                                </p>
                              </div>
                            )}

                            {activeSurah.namingBackground && (
                              <div className="space-y-1 pt-2 border-t border-[#E6DFD1] dark:border-[#124538]">
                                <h3 className="text-xs font-semibold text-[#063D30] dark:text-[#F5DFB3]">
                                  Latar Belakang Penamaan
                                </h3>
                                <p className="text-xs sm:text-sm text-[#354841] dark:text-[#DCE6E1] leading-relaxed">
                                  {activeSurah.namingBackground}
                                </p>
                              </div>
                            )}

                            {activeSurah.mainThemes && activeSurah.mainThemes.length > 0 && (
                              <div className="pt-2 border-t border-[#E6DFD1] dark:border-[#124538] text-xs text-[#4A5D55] dark:text-[#CFE0D9]">
                                <strong className="text-[#063D30] dark:text-[#F5DFB3]">Tema Utama: </strong>
                                {activeSurah.mainThemes.join(' · ')}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Munasabah Prev/Next */}
                        {(activeSurah.relationPrev || activeSurah.relationNext) && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            {activeSurah.relationPrev && (
                              <div className="p-4 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] space-y-1">
                                <div className="font-semibold text-[#063D30] dark:text-[#F5DFB3]">
                                  Korelasi dengan Surah Sebelumnya
                                </div>
                                <p className="text-[#354841] dark:text-[#DCE6E1] leading-relaxed">
                                  {activeSurah.relationPrev}
                                </p>
                              </div>
                            )}
                            {activeSurah.relationNext && (
                              <div className="p-4 rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] space-y-1">
                                <div className="font-semibold text-[#063D30] dark:text-[#F5DFB3]">
                                  Korelasi dengan Surah Sesudahnya
                                </div>
                                <p className="text-[#354841] dark:text-[#DCE6E1] leading-relaxed">
                                  {activeSurah.relationNext}
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Opening Verses Preview */}
                        {previewVerses.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <h3 className="text-xs uppercase tracking-widest font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                                Pratinjau Ayat Pembuka ({previewVerses.length} dari {activeSurah.verseCount} Ayat)
                              </h3>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsSurahPopupOpen(false);
                                  onNavigate('surah-detail', { surahId: activeSurah.number });
                                }}
                                className="text-xs font-semibold text-[#063D30] dark:text-[#F5DFB3] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Baca Seluruh {activeSurah.verseCount} Ayat →
                              </button>
                            </div>

                            {previewVerses.map((v) => (
                              <article
                                key={v.verseKey}
                                className="p-4 sm:p-5 rounded-xl bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/45 text-[#F8F5EC] space-y-2.5"
                              >
                                <div className="flex items-center justify-between gap-2 border-b border-[#C7A56B]/25 pb-2">
                                  <span className="font-mono-data tabular-nums text-xs font-semibold text-[#F5DFB3]">
                                    QS. {v.verseKey}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsSurahPopupOpen(false);
                                      onNavigate('verse', { verseKey: v.verseKey });
                                    }}
                                    className="px-3 py-1 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                                  >
                                    Bedah Ayat →
                                  </button>
                                </div>
                                <p className="font-arabic-uthmani text-2xl text-right text-white leading-loose">
                                  {v.textUthmani}
                                </p>
                                <p className="text-xs sm:text-sm text-[#D7E4DF] leading-relaxed">
                                  {v.translationId}
                                </p>
                              </article>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-[#D8D0C0] dark:border-[#124538] bg-[#F2EDE1] dark:bg-[#022019] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!prevPopupSurah}
                  onClick={() => prevPopupSurah && handleSurahCardClick(prevPopupSurah.number)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#F8F5EC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{prevPopupSurah ? `#${prevPopupSurah.number} ${prevPopupSurah.nameLatin}` : 'Awal Daftar'}</span>
                </button>
                <button
                  type="button"
                  disabled={!nextPopupSurah}
                  onClick={() => nextPopupSurah && handleSurahCardClick(nextPopupSurah.number)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#F8F5EC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                >
                  <span>{nextPopupSurah ? `#${nextPopupSurah.number} ${nextPopupSurah.nameLatin}` : 'Akhir Daftar'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSurahPopupOpen(false);
                    onNavigate('surah-detail', { surahId: selectedSurah.number });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <span>Buka Halaman Surah Lengkap</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsSurahPopupOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-[#063D30] hover:bg-[#0A5745] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
