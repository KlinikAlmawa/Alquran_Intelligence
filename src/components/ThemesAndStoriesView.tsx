import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Maximize2, Search, X } from 'lucide-react';
import { WorkspaceTab } from '../types/quran';

interface ThemeItem {
  id: number;
  slug: string;
  nameId: string;
  nameAr: string | null;
  categoryGroup: string;
  description: string;
  scholarlyBasis: string;
  verses: Array<{
    verseKey: string;
    textUthmani: string;
    translationId: string;
    surahNameLatin: string;
    relevanceJustification: string;
    tafsirSourceRef: string;
  }>;
}

interface StoryItem {
  id: number;
  slug: string;
  category: string;
  title: string;
  arabicName: string | null;
  relatedVerses: string[];
  chronology: string;
  figures: string[];
  confirmedLocation: string;
  tafsirSummary: string;
  hikmah: string[];
  lessons: string[];
  references: string[];
  scholarlyDifferences: string;
}

interface ThemesAndStoriesProps {
  mode: 'themes' | 'stories';
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

const ARCHIVAL_JEWEL_THEMES = [
  {
    surface: 'bg-[#063D30] dark:bg-[#084C3C] border-[#C7A56B]/45 hover:border-[#E5C384]',
    sub: 'text-[#CFE0D9]',
    arabic: 'text-[#E5C384]',
    divider: 'border-[#C7A56B]/30',
  },
  {
    surface: 'bg-[#143658] dark:bg-[#19426B] border-[#78A6D8]/45 hover:border-[#A4C7EE]',
    sub: 'text-[#CCE0F5]',
    arabic: 'text-[#F0D39A]',
    divider: 'border-[#78A6D8]/30',
  },
  {
    surface: 'bg-[#5A3E1B] dark:bg-[#6B4A21] border-[#E0BE7F]/45 hover:border-[#F2D59B]',
    sub: 'text-[#EFE1C6]',
    arabic: 'text-[#F5DFB3]',
    divider: 'border-[#E0BE7F]/30',
  },
  {
    surface: 'bg-[#0F464B] dark:bg-[#14585E] border-[#6BC0C5]/45 hover:border-[#94DCE0]',
    sub: 'text-[#C8EBED]',
    arabic: 'text-[#E5C384]',
    divider: 'border-[#6BC0C5]/30',
  },
  {
    surface: 'bg-[#54212D] dark:bg-[#662837] border-[#D68E9E]/45 hover:border-[#ECB2BF]',
    sub: 'text-[#F2D9DF]',
    arabic: 'text-[#F3CFA0]',
    divider: 'border-[#D68E9E]/30',
  },
  {
    surface: 'bg-[#252B54] dark:bg-[#2F3769] border-[#9298DC]/45 hover:border-[#B5BAF0]',
    sub: 'text-[#D6DAFA]',
    arabic: 'text-[#E5C384]',
    divider: 'border-[#9298DC]/30',
  },
];

export const ThemesAndStoriesView: React.FC<ThemesAndStoriesProps> = ({ mode, onNavigate }) => {
  const [themes, setThemes] = useState<ThemeItem[]>([]);
  const [selectedThemeSlug, setSelectedThemeSlug] = useState<string>('tauhid');
  const [themeQuery, setThemeQuery] = useState('');
  const [isThemePopupOpen, setIsThemePopupOpen] = useState(false);
  const popupBodyRef = useRef<HTMLDivElement | null>(null);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [selectedStorySlug, setSelectedStorySlug] = useState<string>('nabi-adam');
  const [storyFilter, setStoryFilter] = useState<'all' | 'Kisah Nabi & Rasul' | 'Kisah Tokoh & Umat'>('all');
  const [storyQuery, setStoryQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (mode !== 'themes') {
      setIsThemePopupOpen(false);
    }
  }, [mode]);

  useEffect(() => {
    if (isThemePopupOpen && popupBodyRef.current) {
      popupBodyRef.current.scrollTop = 0;
    }
  }, [isThemePopupOpen, selectedThemeSlug]);

  useEffect(() => {
    if (!isThemePopupOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsThemePopupOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isThemePopupOpen]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      fetch('/api/themes', { cache: 'no-store' }).then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error((body && body.error) || 'Gagal memuat indeks tematik dari PostgreSQL.');
        return body;
      }),
      fetch('/api/stories', { cache: 'no-store' }).then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error((body && body.error) || 'Gagal memuat kisah Al-Qur\'an dari PostgreSQL.');
        return body;
      }),
    ])
      .then(([tData, sData]) => {
        if (!active) return;
        setThemes(tData.themes || []);
        setStories(sData.stories || []);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.message || 'Gagal memuat data tema dan kisah.');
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
        <p className="text-xs text-[#4A5D55] dark:text-[#B5C4BD]">Memuat indeks tematik dan kisah Al-Qur&apos;an dari PostgreSQL...</p>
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

  // BAGIAN 8: INDEKS TEMATIK AL-QUR'AN
  if (mode === 'themes') {
    const filteredThemes = themes.filter(
      (t) =>
        t.nameId.toLowerCase().includes(themeQuery.toLowerCase()) ||
        t.categoryGroup.toLowerCase().includes(themeQuery.toLowerCase())
    );
    const activeTheme = themes.find((t) => t.slug === selectedThemeSlug) || filteredThemes[0];
    const activeThemeIndex = activeTheme
      ? filteredThemes.findIndex((t) => t.slug === activeTheme.slug)
      : -1;
    const prevTheme = activeThemeIndex > 0 ? filteredThemes[activeThemeIndex - 1] : null;
    const nextTheme =
      activeThemeIndex >= 0 && activeThemeIndex < filteredThemes.length - 1
        ? filteredThemes[activeThemeIndex + 1]
        : null;

    const handleSelectTheme = (slug: string) => {
      setSelectedThemeSlug(slug);
      setIsThemePopupOpen(true);
    };

    return (
      <div className="space-y-8">
        <div className="border-b border-[#D8D0C0] dark:border-[#124538] pb-6">
          <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
            Tafsir Maudhu&apos;i · 24 Kategori Tematik
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#063D30] dark:text-white mt-1">
            Indeks Tematik Al-Qur&apos;an
          </h1>
          <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD] mt-2 max-w-3xl">
            Klasifikasi ayat berbasis relevansi makna dan rujukan kitab tafsir, bukan sekadar pencocokan kata
            permukaan. Klik salah satu panel tema untuk memunculkan detail dan penjelasan lengkap di halaman depan.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7A6438] dark:text-[#C7A56B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={themeQuery}
                onChange={(e) => setThemeQuery(e.target.value)}
                placeholder="Filter 24 tema Al-Qur'an..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-xs"
              />
            </div>

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredThemes.map((t, idx) => {
                const isActive = activeTheme?.slug === t.slug;
                const theme = ARCHIVAL_JEWEL_THEMES[idx % ARCHIVAL_JEWEL_THEMES.length];

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTheme(t.slug)}
                    className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#C7A56B] dark:bg-[#DFB76E] text-[#022C22] border-[#022C22] dark:border-white shadow-md'
                        : `${theme.surface} text-white`
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{t.nameId}</div>
                      <div className={`text-[11px] ${isActive ? 'text-[#143D32]' : theme.sub}`}>
                        {t.categoryGroup} · {t.verses.length} ayat terkurasi
                      </div>
                    </div>
                    {t.nameAr && (
                      <span
                        className={`font-arabic-standard text-lg shrink-0 ${
                          isActive ? 'text-[#022C22]' : theme.arabic
                        }`}
                      >
                        {t.nameAr}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {activeTheme && (
            <div className="lg:col-span-8 space-y-5">
              <div
                onClick={() => setIsThemePopupOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setIsThemePopupOpen(true);
                  }
                }}
                className="bg-[#063D30] dark:bg-[#042E24] text-[#F8F5EC] rounded-2xl p-6 border border-[#C7A56B]/50 hover:border-[#F5DFB3] transition-colors space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs uppercase tracking-widest text-[#E5C384]">
                    {activeTheme.categoryGroup}
                  </span>
                  {activeTheme.nameAr && (
                    <span className="font-arabic-standard text-2xl text-[#E5C384]">
                      {activeTheme.nameAr}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-3xl font-semibold text-white">{activeTheme.nameId}</h2>
                <p className="text-sm text-[#E4EDE9]">{activeTheme.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-xs text-[#CFE0D9]">
                    Dasar Klasifikasi: {activeTheme.scholarlyBasis}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsThemePopupOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka Pop-Up Penjelasan</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {activeTheme.verses.map((v, idx) => {
                  const verseTheme = ARCHIVAL_JEWEL_THEMES[(idx + 1) % ARCHIVAL_JEWEL_THEMES.length];
                  return (
                    <article
                      key={v.verseKey}
                      onClick={() => setIsThemePopupOpen(true)}
                      className={`${verseTheme.surface} text-[#F8F5EC] border rounded-2xl p-6 space-y-3 cursor-pointer`}
                    >
                      <div className={`flex items-center justify-between gap-3 border-b pb-2 ${verseTheme.divider}`}>
                        <span className="font-mono-data text-xs font-semibold text-[#F5DFB3]">
                          QS. {v.surahNameLatin} ({v.verseKey})
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate('verse', { verseKey: v.verseKey });
                          }}
                          className="px-3 py-1 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          Bedah Ayat →
                        </button>
                      </div>
                      <p className="font-arabic-uthmani text-2xl text-right text-white">
                        {v.textUthmani}
                      </p>
                      <p className={`text-sm ${verseTheme.sub}`}>{v.translationId}</p>
                      <div className="p-3.5 rounded-xl bg-black/25 border border-white/15 text-xs space-y-1">
                        <div className="text-[#F8F5EC]">
                          <strong className="text-[#F5DFB3]">Relevansi Tafsir: </strong>
                          {v.relevanceJustification}
                        </div>
                        <div className={`font-mono-data text-[11px] ${verseTheme.sub}`}>
                          Sumber: {v.tafsirSourceRef}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Foreground Pop-Up Detail & Penjelasan Tema */}
        {isThemePopupOpen && activeTheme && (
          <div
            className="fixed inset-0 z-50 bg-[#021C16]/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
            onClick={() => setIsThemePopupOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="theme-popup-title"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden bg-[#FBF9F5] dark:bg-[#03261E] border border-[#C7A56B]/60 shadow-2xl"
            >
              {/* Pop-Up Header */}
              <div className="bg-[#063D30] dark:bg-[#042E24] text-[#F8F5EC] border-b border-[#C7A56B]/40 px-6 py-5 flex items-start justify-between gap-4 shrink-0">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5C384]">
                    <span className="uppercase tracking-widest">{activeTheme.categoryGroup}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-data tabular-nums">
                      {activeTheme.verses.length} Ayat Terkurasi
                    </span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <h2
                      id="theme-popup-title"
                      className="font-display text-2xl sm:text-3xl font-semibold text-white"
                    >
                      {activeTheme.nameId}
                    </h2>
                    {activeTheme.nameAr && (
                      <span className="font-arabic-standard text-2xl text-[#E5C384]">
                        {activeTheme.nameAr}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsThemePopupOpen(false)}
                  aria-label="Tutup jendela detail tema"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#042820] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Tutup</span>
                </button>
              </div>

              {/* Pop-Up Body */}
              <div ref={popupBodyRef} className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="rounded-xl bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] p-5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7A6438] dark:text-[#E5C384]">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Penjelasan Tema &amp; Dasar Klasifikasi Ilmiah</span>
                  </div>
                  <p className="text-sm sm:text-base text-[#14241E] dark:text-[#F2EEE4] leading-relaxed">
                    {activeTheme.description}
                  </p>
                  <div className="pt-2 border-t border-[#E6DFD1] dark:border-[#124538] text-xs text-[#4A5D55] dark:text-[#CFE0D9]">
                    <strong className="text-[#063D30] dark:text-[#F5DFB3]">Dasar Klasifikasi: </strong>
                    {activeTheme.scholarlyBasis}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs uppercase tracking-widest font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Ayat-Ayat Utama &amp; Penjelasan Tafsir ({activeTheme.verses.length})
                  </h3>

                  {activeTheme.verses.map((v, idx) => {
                    const verseTheme = ARCHIVAL_JEWEL_THEMES[(idx + 1) % ARCHIVAL_JEWEL_THEMES.length];
                    return (
                      <article
                        key={v.verseKey}
                        className={`${verseTheme.surface} text-[#F8F5EC] border rounded-2xl p-5 sm:p-6 space-y-3`}
                      >
                        <div className={`flex items-center justify-between gap-3 border-b pb-2.5 ${verseTheme.divider}`}>
                          <span className="font-mono-data tabular-nums text-xs font-semibold text-[#F5DFB3]">
                            QS. {v.surahNameLatin} ({v.verseKey})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsThemePopupOpen(false);
                              onNavigate('verse', { verseKey: v.verseKey });
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            Bedah Ayat →
                          </button>
                        </div>

                        <p className="font-arabic-uthmani text-2xl sm:text-3xl text-right text-white leading-loose">
                          {v.textUthmani}
                        </p>
                        <p className={`text-sm leading-relaxed ${verseTheme.sub}`}>
                          {v.translationId}
                        </p>

                        <div className="p-4 rounded-xl bg-black/25 border border-white/15 text-xs space-y-1.5">
                          <div className="text-[#F8F5EC] leading-relaxed">
                            <strong className="text-[#F5DFB3]">Penjelasan &amp; Relevansi Tafsir: </strong>
                            {v.relevanceJustification}
                          </div>
                          <div className={`font-mono-data text-[11px] ${verseTheme.sub}`}>
                            Rujukan: {v.tafsirSourceRef}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* Pop-Up Footer Navigation */}
              <div className="border-t border-[#D8D0C0] dark:border-[#124538] bg-[#F2EDE1] dark:bg-[#022019] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!prevTheme}
                    onClick={() => prevTheme && setSelectedThemeSlug(prevTheme.slug)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#F8F5EC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{prevTheme ? prevTheme.nameId : 'Awal Daftar'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextTheme}
                    onClick={() => nextTheme && setSelectedThemeSlug(nextTheme.slug)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#042E24] border border-[#D8D0C0] dark:border-[#124538] text-xs font-medium text-[#063D30] dark:text-[#F8F5EC] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                  >
                    <span>{nextTheme ? nextTheme.nameId : 'Akhir Daftar'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsThemePopupOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-[#063D30] hover:bg-[#0A5745] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Tutup Pop-Up
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // BAGIAN 9: ENSIKLOPEDIA 28 KISAH DALAM AL-QUR'AN
  const filteredStories = stories.filter((s) => {
    const matchCat = storyFilter === 'all' || s.category === storyFilter;
    const matchQ =
      !storyQuery.trim() ||
      s.title.toLowerCase().includes(storyQuery.toLowerCase()) ||
      (s.arabicName || '').includes(storyQuery);
    return matchCat && matchQ;
  });
  const activeStory = stories.find((s) => s.slug === selectedStorySlug) || filteredStories[0];

  return (
    <div className="space-y-8">
      <div className="border-b border-[#D8D0C0] dark:border-[#124538] pb-6">
        <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
          Qashashul Qur&apos;an · 28 Entri Terverifikasi
        </p>
        <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#063D30] dark:text-white mt-1">
          Ensiklopedia Kisah dalam Al-Qur&apos;an
        </h1>
        <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD] mt-2 max-w-3xl">
          Menghimpun kisah 19 Nabi &amp; Rasul serta 9 tokoh dan umat terdahulu lengkap dengan ayat terkait,
          kronologi, lokasi yang dapat dipastikan secara ilmiah, ringkasan tafsir, hikmah, dan perbedaan
          pendapat ulama.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7A6438] dark:text-[#C7A56B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={storyQuery}
            onChange={(e) => setStoryQuery(e.target.value)}
            placeholder="Cari kisah Nabi atau tokoh (mis. Yusuf, Ashabul Kahfi, Dzulqarnain)..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-xs"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#063D30] dark:bg-[#042820] border border-[#C7A56B]/35 rounded-lg">
          {(['all', 'Kisah Nabi & Rasul', 'Kisah Tokoh & Umat'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setStoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                storyFilter === cat
                  ? 'bg-[#C7A56B] text-[#022C22] font-semibold shadow-sm'
                  : 'text-[#DFD8CA] hover:text-white'
              }`}
            >
              {cat === 'all' ? `Semua (${stories.length})` : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
          {filteredStories.map((st, idx) => {
            const active = activeStory?.slug === st.slug;
            const storyThemes = [
              {
                surface: 'bg-[#063D30] dark:bg-[#084C3C] border-[#C7A56B]/45 hover:border-[#E5C384]',
                sub: 'text-[#CFE0D9]',
                arabic: 'text-[#E5C384]',
              },
              {
                surface: 'bg-[#143658] dark:bg-[#19426B] border-[#78A6D8]/45 hover:border-[#A4C7EE]',
                sub: 'text-[#CCE0F5]',
                arabic: 'text-[#F0D39A]',
              },
              {
                surface: 'bg-[#5A3E1B] dark:bg-[#6B4A21] border-[#E0BE7F]/45 hover:border-[#F2D59B]',
                sub: 'text-[#EFE1C6]',
                arabic: 'text-[#F5DFB3]',
              },
              {
                surface: 'bg-[#0F464B] dark:bg-[#14585E] border-[#6BC0C5]/45 hover:border-[#94DCE0]',
                sub: 'text-[#C8EBED]',
                arabic: 'text-[#E5C384]',
              },
              {
                surface: 'bg-[#54212D] dark:bg-[#662837] border-[#D68E9E]/45 hover:border-[#ECB2BF]',
                sub: 'text-[#F2D9DF]',
                arabic: 'text-[#F3CFA0]',
              },
              {
                surface: 'bg-[#252B54] dark:bg-[#2F3769] border-[#9298DC]/45 hover:border-[#B5BAF0]',
                sub: 'text-[#D6DAFA]',
                arabic: 'text-[#E5C384]',
              },
            ];
            const theme = storyThemes[idx % storyThemes.length];

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStorySlug(st.slug)}
                className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#C7A56B] dark:bg-[#DFB76E] text-[#022C22] border-[#022C22] dark:border-white shadow-md'
                    : `${theme.surface} text-white`
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">{st.title}</div>
                  <div className={`text-[11px] ${active ? 'text-[#143D32]' : theme.sub}`}>
                    {st.category} · {st.relatedVerses.length} ayat kunci
                  </div>
                </div>
                {st.arabicName && (
                  <span
                    className={`font-arabic-standard text-base shrink-0 ${
                      active ? 'text-[#022C22]' : theme.arabic
                    }`}
                  >
                    {st.arabicName}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeStory && (
          <article className="lg:col-span-8 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#C7A56B]/30 pb-4">
              <div>
                <span className="text-xs font-semibold text-[#E5C384]">
                  {activeStory.category}
                </span>
                <h2 className="font-display text-3xl font-semibold text-white mt-0.5">
                  {activeStory.title}
                </h2>
              </div>
              {activeStory.arabicName && (
                <span className="font-arabic-standard text-2xl text-[#E5C384]">
                  {activeStory.arabicName}
                </span>
              )}
            </div>

            <div className="space-y-4 text-sm text-[#E4EDE9] leading-relaxed">
              <div>
                <h3 className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                  Kronologi Kisah dalam Al-Qur&apos;an
                </h3>
                <p className="mt-1">{activeStory.chronology}</p>
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-wider font-semibold text-[#F5DFB3]">
                  Ringkasan Tafsir Mu&apos;tabar
                </h3>
                <p className="mt-1">{activeStory.tafsirSummary}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#143658]/90 border border-[#78A6D8]/40 text-[#DCEAF7]">
                <span className="font-semibold text-[#F5DFB3]">Tokoh Terlibat</span>
                <ul className="mt-1.5 space-y-1">
                  {activeStory.figures.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-[#5A3E1B]/90 border border-[#E0BE7F]/40 text-[#EFE1C6]">
                <span className="font-semibold text-[#F5DFB3]">
                  Lokasi Geografis (Sesuai Sumber Primer)
                </span>
                <p className="mt-1.5 leading-relaxed">{activeStory.confirmedLocation}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#0F464B]/90 border border-[#6BC0C5]/40 text-[#D4F0F2]">
                <span className="font-semibold text-[#F5DFB3]">Hikmah Utama</span>
                <ul className="mt-1.5 space-y-1">
                  {activeStory.hikmah.map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-[#252B54]/90 border border-[#9298DC]/40 text-[#E0E3FA]">
                <span className="font-semibold text-[#F5DFB3]">Pelajaran Praktis</span>
                <ul className="mt-1.5 space-y-1">
                  {activeStory.lessons.map((l) => (
                    <li key={l}>• {l}</li>
                  ))}
                </ul>
              </div>
            </div>

            {activeStory.scholarlyDifferences && (
              <div className="p-4 rounded-xl bg-[#54212D]/90 border border-[#D68E9E]/40 text-xs space-y-1">
                <strong className="text-[#F5DFB3]">
                  Catatan Perbedaan Pendapat Ulama:
                </strong>
                <p className="text-[#F4E1E5]">{activeStory.scholarlyDifferences}</p>
              </div>
            )}

            <div className="pt-4 border-t border-[#C7A56B]/30 space-y-2">
              <span className="text-xs font-semibold text-[#F5DFB3]">
                Ayat Kunci Terkait (Klik untuk Bedah Ayat):
              </span>
              <div className="flex flex-wrap gap-2">
                {activeStory.relatedVerses.map((vk) => (
                  <button
                    key={vk}
                    type="button"
                    onClick={() => onNavigate('verse', { verseKey: vk })}
                    className="px-3 py-1.5 rounded-lg bg-[#C7A56B] text-[#022C22] text-xs font-mono-data font-semibold hover:bg-[#DFB76E] transition-colors cursor-pointer"
                  >
                    QS. {vk} →
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-mono-data text-[#CFE0D9] pt-1">
                Referensi: {activeStory.references.join(' · ')}
              </p>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};
