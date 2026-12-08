import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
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

export const ThemesAndStoriesView: React.FC<ThemesAndStoriesProps> = ({ mode, onNavigate }) => {
  const [themes, setThemes] = useState<ThemeItem[]>([]);
  const [selectedThemeSlug, setSelectedThemeSlug] = useState<string>('tauhid');
  const [themeQuery, setThemeQuery] = useState('');

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [selectedStorySlug, setSelectedStorySlug] = useState<string>('nabi-adam');
  const [storyFilter, setStoryFilter] = useState<'all' | 'Kisah Nabi & Rasul' | 'Kisah Tokoh & Umat'>('all');
  const [storyQuery, setStoryQuery] = useState('');

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch('/api/themes').then((r) => r.json()),
      fetch('/api/stories').then((r) => r.json()),
    ])
      .then(([tData, sData]) => {
        if (!active) return;
        setThemes(tData.themes || []);
        setStories(sData.stories || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="h-80 rounded-2xl bg-[#EAE4D7] dark:bg-[#042820] animate-pulse" />;
  }

  // BAGIAN 8: INDEKS TEMATIK AL-QUR'AN
  if (mode === 'themes') {
    const filteredThemes = themes.filter(
      (t) =>
        t.nameId.toLowerCase().includes(themeQuery.toLowerCase()) ||
        t.categoryGroup.toLowerCase().includes(themeQuery.toLowerCase())
    );
    const activeTheme = themes.find((t) => t.slug === selectedThemeSlug) || filteredThemes[0];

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
            permukaan. Pilih satu tema untuk menelaah ayat-ayat kunci beserta justifikasi tafsirnya.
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

            <div className="space-y-1.5 max-h-[600px] overflow-y-auto pr-1">
              {filteredThemes.map((t) => {
                const isActive = activeTheme?.slug === t.slug;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedThemeSlug(t.slug)}
                    className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#063D30] text-white border-[#C7A56B]'
                        : 'bg-white dark:bg-[#042820] border-[#D8D0C0] dark:border-[#124538] hover:border-[#C7A56B]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{t.nameId}</div>
                      <div className={`text-[11px] ${isActive ? 'text-[#DFD8CA]' : 'text-[#6B7A73] dark:text-[#9CB0A7]'}`}>
                        {t.categoryGroup} · {t.verses.length} ayat terkurasi
                      </div>
                    </div>
                    {t.nameAr && (
                      <span className={`font-arabic-standard text-lg ${isActive ? 'text-[#C7A56B]' : 'text-[#063D30] dark:text-[#C7A56B]'}`}>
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
              <div className="bg-[#063D30] text-[#F8F5EC] rounded-2xl p-6 border border-[#C7A56B]/30 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs uppercase tracking-widest text-[#C7A56B]">
                    {activeTheme.categoryGroup}
                  </span>
                  {activeTheme.nameAr && (
                    <span className="font-arabic-standard text-2xl text-[#C7A56B]">
                      {activeTheme.nameAr}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-3xl font-semibold text-white">{activeTheme.nameId}</h2>
                <p className="text-sm text-[#DFD8CA]">{activeTheme.description}</p>
                <p className="text-xs text-[#B8C7C1] pt-1">
                  Dasar Klasifikasi: {activeTheme.scholarlyBasis}
                </p>
              </div>

              <div className="space-y-4">
                {activeTheme.verses.map((v) => (
                  <article
                    key={v.verseKey}
                    className="bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-[#EAE4D7] dark:border-[#124538] pb-2">
                      <span className="font-mono-data text-xs font-semibold text-[#063D30] dark:text-[#C7A56B]">
                        QS. {v.surahNameLatin} ({v.verseKey})
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('verse', { verseKey: v.verseKey })}
                        className="px-3 py-1 rounded-lg bg-[#063D30] text-white text-xs font-medium cursor-pointer"
                      >
                        Bedah Ayat →
                      </button>
                    </div>
                    <p className="font-arabic-uthmani text-2xl text-right text-[#14241E] dark:text-white">
                      {v.textUthmani}
                    </p>
                    <p className="text-sm text-[#23322C] dark:text-[#DCE5E0]">{v.translationId}</p>
                    <div className="p-3 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] text-xs space-y-1">
                      <div>
                        <strong className="text-[#063D30] dark:text-[#C7A56B]">Relevansi Tafsir: </strong>
                        {v.relevanceJustification}
                      </div>
                      <div className="font-mono-data text-[11px] text-[#6B7A73] dark:text-[#9CB0A7]">
                        Sumber: {v.tafsirSourceRef}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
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
        <div className="flex items-center gap-1 p-1 bg-[#EAE4D7] dark:bg-[#042820] rounded-lg">
          {(['all', 'Kisah Nabi & Rasul', 'Kisah Tokoh & Umat'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setStoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                storyFilter === cat
                  ? 'bg-white dark:bg-[#063D30] text-[#063D30] dark:text-white shadow-sm'
                  : 'text-[#5A6B63] dark:text-[#A9BBB3]'
              }`}
            >
              {cat === 'all' ? `Semua (${stories.length})` : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-1.5 max-h-[680px] overflow-y-auto pr-1">
          {filteredStories.map((st) => {
            const active = activeStory?.slug === st.slug;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStorySlug(st.slug)}
                className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#063D30] text-white border-[#C7A56B]'
                    : 'bg-white dark:bg-[#042820] border-[#D8D0C0] dark:border-[#124538] hover:border-[#C7A56B]'
                }`}
              >
                <div>
                  <div className="text-sm font-semibold">{st.title}</div>
                  <div className={`text-[11px] ${active ? 'text-[#DFD8CA]' : 'text-[#6B7A73] dark:text-[#9CB0A7]'}`}>
                    {st.category} · {st.relatedVerses.length} ayat kunci
                  </div>
                </div>
                {st.arabicName && (
                  <span className={`font-arabic-standard text-base ${active ? 'text-[#C7A56B]' : 'text-[#063D30] dark:text-[#C7A56B]'}`}>
                    {st.arabicName}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeStory && (
          <article className="lg:col-span-8 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 lg:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE4D7] dark:border-[#124538] pb-4">
              <div>
                <span className="text-xs font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                  {activeStory.category}
                </span>
                <h2 className="font-display text-3xl font-semibold text-[#063D30] dark:text-white mt-0.5">
                  {activeStory.title}
                </h2>
              </div>
              {activeStory.arabicName && (
                <span className="font-arabic-standard text-2xl text-[#063D30] dark:text-[#C7A56B]">
                  {activeStory.arabicName}
                </span>
              )}
            </div>

            <div className="space-y-4 text-sm text-[#1E2E28] dark:text-[#E4DFD3] leading-relaxed">
              <div>
                <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                  Kronologi Kisah dalam Al-Qur&apos;an
                </h3>
                <p className="mt-1">{activeStory.chronology}</p>
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-wider font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                  Ringkasan Tafsir Mu&apos;tabar
                </h3>
                <p className="mt-1">{activeStory.tafsirSummary}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]">
                <span className="font-semibold text-[#7A6438] dark:text-[#C7A56B]">Tokoh Terlibat</span>
                <ul className="mt-1.5 space-y-1">
                  {activeStory.figures.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]">
                <span className="font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                  Lokasi Geografis (Sesuai Sumber Primer)
                </span>
                <p className="mt-1.5 leading-relaxed">{activeStory.confirmedLocation}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-[#EAE4D7] dark:border-[#124538]">
                <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">Hikmah Utama</span>
                <ul className="mt-1.5 space-y-1">
                  {activeStory.hikmah.map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl border border-[#EAE4D7] dark:border-[#124538]">
                <span className="font-semibold text-[#063D30] dark:text-[#C7A56B]">Pelajaran Praktis</span>
                <ul className="mt-1.5 space-y-1">
                  {activeStory.lessons.map((l) => (
                    <li key={l}>• {l}</li>
                  ))}
                </ul>
              </div>
            </div>

            {activeStory.scholarlyDifferences && (
              <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] text-xs space-y-1">
                <strong className="text-[#7A6438] dark:text-[#C7A56B]">
                  Catatan Perbedaan Pendapat Ulama:
                </strong>
                <p className="text-[#2A3B34] dark:text-[#DCE5E0]">{activeStory.scholarlyDifferences}</p>
              </div>
            )}

            <div className="pt-4 border-t border-[#EAE4D7] dark:border-[#124538] space-y-2">
              <span className="text-xs font-semibold text-[#063D30] dark:text-white">
                Ayat Kunci Terkait (Klik untuk Bedah Ayat):
              </span>
              <div className="flex flex-wrap gap-2">
                {activeStory.relatedVerses.map((vk) => (
                  <button
                    key={vk}
                    type="button"
                    onClick={() => onNavigate('verse', { verseKey: vk })}
                    className="px-3 py-1.5 rounded-lg bg-[#063D30] text-white text-xs font-mono-data hover:bg-[#0A5745] cursor-pointer"
                  >
                    QS. {vk} →
                  </button>
                ))}
              </div>
              <p className="text-[11px] font-mono-data text-[#6B7A73] dark:text-[#9CB0A7] pt-1">
                Referensi: {activeStory.references.join(' · ')}
              </p>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};
