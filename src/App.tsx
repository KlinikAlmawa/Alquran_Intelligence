import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun, Maximize2, Minimize2, LogOut, RefreshCw, AlertTriangle } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OverviewData, WorkspaceTab } from './types/quran';
import { DashboardView } from './components/DashboardView';
import { SurahExplorerView } from './components/SurahExplorerView';
import { SurahDetailView } from './components/SurahDetailView';
import { VerseDissectionView } from './components/VerseDissectionView';
import { HistoryAndMakkiyahView } from './components/HistoryAndMakkiyahView';
import { UlumAndReferencesView } from './components/UlumAndReferencesView';
import { ThemesAndStoriesView } from './components/ThemesAndStoriesView';
import { MunasabahAndStatsView } from './components/MunasabahAndStatsView';
import { WorkspaceAndAdminView } from './components/WorkspaceAndAdminView';

const SUB_NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'surahs', label: '114 Surah' },
  { id: 'verse', label: 'Bedah Ayat' },
  { id: 'history', label: 'Sejarah Wahyu' },
  { id: 'makkiyah', label: 'Makkiyah & Madaniyah' },
  { id: 'ulum', label: 'Ulumul Qur\'an' },
  { id: 'themes', label: 'Indeks Tematik' },
  { id: 'stories', label: 'Kisah Al-Qur\'an' },
  { id: 'munasabah', label: 'Peta Munasabah' },
  { id: 'statistics', label: 'Statistik & Cari' },
  { id: 'mushaf', label: 'Struktur Mushaf' },
  { id: 'references', label: 'Referensi Kitab' },
  { id: 'workspace', label: 'Ruang Belajar' },
  { id: 'admin', label: 'Panel Editorial' },
];

const AppShell: React.FC = () => {
  const {
    firebaseUser,
    dbUser,
    signInWithGoogle,
    logout,
    darkMode,
    toggleDarkMode,
    readingMode,
    toggleReadingMode,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [activeSurahId, setActiveSurahId] = useState<number>(1);
  const [activeVerseKey, setActiveVerseKey] = useState<string>('1:1');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [verseHighlightQuery, setVerseHighlightQuery] = useState<string>('');
  const [cameFromSearch, setCameFromSearch] = useState<boolean>(false);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [overviewErrorCode, setOverviewErrorCode] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchOverview = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 35000);

    setLoadingOverview(true);
    setOverviewError(null);
    setOverviewErrorCode(null);

    fetch('/api/overview', {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          const errMsg =
            (body && typeof body.error === 'string' && body.error) ||
            'Gagal memuat korpus Al-Qur\'an dari PostgreSQL.';
          const errCode = body && typeof body.code === 'string' ? body.code : `HTTP_${res.status}`;
          const err = new Error(errMsg) as Error & { code?: string };
          err.code = errCode;
          throw err;
        }
        return body as OverviewData;
      })
      .then((data: OverviewData) => {
        if (!data || !Array.isArray(data.surahsSummary) || data.surahsSummary.length === 0) {
          throw new Error('Data 114 surah Al-Qur\'an belum tersedia di respons server.');
        }
        setOverview(data);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setOverviewError('Permintaan ke server melebihi batas waktu saat menyambungkan ke PostgreSQL.');
          setOverviewErrorCode('REQUEST_TIMEOUT');
          return;
        }
        const errObj = err as { message?: string; code?: string };
        setOverviewError(errObj?.message || 'Terjadi kesalahan saat menghubungkan ke server PostgreSQL.');
        setOverviewErrorCode(errObj?.code || null);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        setLoadingOverview(false);
      });
  }, []);

  useEffect(() => {
    fetchOverview();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchOverview]);

  const handleNavigate = useCallback(
    (
      tab: WorkspaceTab,
      payload?: { surahId?: number; verseKey?: string; query?: string; fromSearch?: boolean }
    ) => {
      if (payload?.surahId) setActiveSurahId(payload.surahId);
      if (payload?.verseKey) setActiveVerseKey(payload.verseKey);
      if (payload?.query !== undefined) setSearchQuery(payload.query);
      if (tab === 'verse') {
        if (payload?.fromSearch) {
          setCameFromSearch(true);
          setVerseHighlightQuery(payload.query ?? '');
        } else if (payload?.verseKey) {
          setCameFromSearch(false);
          setVerseHighlightQuery('');
        }
      } else if (tab !== 'statistics') {
        setCameFromSearch(false);
      }
      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const isLibraryActive = ['history', 'makkiyah', 'ulum', 'themes', 'stories', 'mushaf', 'references'].includes(
    activeTab
  );
  const isResearchActive = ['munasabah', 'statistics', 'workspace', 'admin'].includes(activeTab);

  return (
    <div className="min-h-screen flex flex-col islamic-lattice-bg bg-[#F8F5EC] dark:bg-[#021C16] text-[#14241E] dark:text-[#F4EFE4]">
      {/* Strict 3-Zone Top Bar Contract */}
      {!readingMode && (
        <header className="sticky top-0 z-40 bg-[#F8F5EC]/95 dark:bg-[#021C16]/95 backdrop-blur-sm border-b border-[#D8D0C0] dark:border-[#124538]">
          <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Single wordmark with slow, seamless editorial marquee */}
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              aria-label="Al-Qur'an Intelligence — Kembali ke Dashboard"
              className="header-marquee-container header-marquee-mask overflow-hidden flex-1 min-w-0 max-w-[210px] sm:max-w-[270px] lg:max-w-[300px] xl:max-w-[340px] py-2 text-left font-display text-2xl font-bold tracking-[0.02em] text-[#063D30] dark:text-[#F8F5EC] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C7A56B] rounded-sm"
            >
              <span className="header-marquee-track">
                <span className="inline-flex items-center gap-6 pr-6">
                  <span>Al-Qur&apos;an Intelligence</span>
                  <span aria-hidden="true" className="text-xs text-[#C7A56B]">
                    ✦
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="header-marquee-clone inline-flex items-center gap-6 pr-6"
                >
                  <span>Al-Qur&apos;an Intelligence</span>
                  <span className="text-xs text-[#C7A56B]">✦</span>
                </span>
              </span>
            </button>

            {/* Zone 2: 5 concise single-line nav links */}
            <nav className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-[#4A5D55] dark:text-[#B5C4BD]">
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className={`hover:text-[#063D30] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'text-[#063D30] dark:text-white border-b-2 border-[#C7A56B]'
                    : ''
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('surahs')}
                className={`hover:text-[#063D30] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                  activeTab === 'surahs' || activeTab === 'surah-detail'
                    ? 'text-[#063D30] dark:text-white border-b-2 border-[#C7A56B]'
                    : ''
                }`}
              >
                114 Surah
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('verse')}
                className={`hover:text-[#063D30] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                  activeTab === 'verse'
                    ? 'text-[#063D30] dark:text-white border-b-2 border-[#C7A56B]'
                    : ''
                }`}
              >
                Bedah Ayat
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('ulum')}
                className={`hover:text-[#063D30] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                  isLibraryActive
                    ? 'text-[#063D30] dark:text-white border-b-2 border-[#C7A56B]'
                    : ''
                }`}
              >
                Perpustakaan
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('statistics')}
                className={`hover:text-[#063D30] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                  isResearchActive
                    ? 'text-[#063D30] dark:text-white border-b-2 border-[#C7A56B]'
                    : ''
                }`}
              >
                Riset &amp; Admin
              </button>
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="flex items-center gap-3 shrink-0">
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => handleNavigate('workspace')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#063D30] rounded-lg hover:bg-[#0A5745] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {dbUser?.displayName || firebaseUser.email?.split('@')[0] || 'Ruang Peneliti'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#063D30] rounded-lg hover:bg-[#0A5745] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Masuk Peneliti
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Workspace Module Navigation Strip & Preferences Toolbar */}
      <div className="border-b border-[#EAE4D7] dark:border-[#124538] bg-white/80 dark:bg-[#042820]/80 no-print">
        <div className="max-w-[1360px] mx-auto px-6 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {SUB_NAV_ITEMS.map((item) => {
              const isCurrent =
                activeTab === item.id || (item.id === 'surahs' && activeTab === 'surah-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'bg-[#063D30] text-white'
                      : 'hover:bg-[#F2EDE1] dark:hover:bg-[#022C22]'
                  }`}
                >
                  <span className={isCurrent ? 'emerald-gold-text-dark font-semibold' : 'emerald-gold-text-light'}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Malam'}
              className="p-2 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-[#063D30] dark:text-[#C7A56B] hover:border-[#C7A56B] cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={toggleReadingMode}
              title={readingMode ? 'Keluar Mode Fokus Membaca' : 'Mode Fokus Membaca'}
              className="p-2 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-[#063D30] dark:text-[#C7A56B] hover:border-[#C7A56B] cursor-pointer"
            >
              {readingMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            {firebaseUser && (
              <button
                type="button"
                onClick={logout}
                title="Keluar Akun"
                className="p-2 rounded-lg border border-[#D8D0C0] dark:border-[#124538] text-[#5A6B63] hover:text-red-600 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Slow Blinking Gold-Emerald Marquee Directly Below Al-Qur'an Intelligence Header */}
        {!readingMode && (
          <div className="bg-gradient-to-r from-[#042A21] via-[#063D30] to-[#042A21] border-t border-[#C7A56B]/30 py-1.5">
            <div className="max-w-[1360px] mx-auto px-6 dashboard-marquee-container dashboard-marquee-mask overflow-hidden">
              <div className="dashboard-marquee-track dashboard-marquee-track-grand whitespace-nowrap text-xs font-medium tracking-wide">
                <span className="inline-flex items-center gap-6 pr-6">
                  <span className="emerald-gold-text-dark">
                    The Complete Digital Qur&apos;an Knowledge Library · 114 Surah · 6.236 Ayat Rasm Utsmani · 30 Juz · 6 Kitab Tafsir Mu&apos;tabar · Asbabun Nuzul · Ulumul Qur&apos;an · Peta Munasabah
                  </span>
                  <span aria-hidden="true" className="text-[10px] text-[#C7A56B]">✦</span>
                </span>
                <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-6 pr-6">
                  <span className="emerald-gold-text-dark">
                    The Complete Digital Qur&apos;an Knowledge Library · 114 Surah · 6.236 Ayat Rasm Utsmani · 30 Juz · 6 Kitab Tafsir Mu&apos;tabar · Asbabun Nuzul · Ulumul Qur&apos;an · Peta Munasabah
                  </span>
                  <span className="text-[10px] text-[#C7A56B]">✦</span>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8 lg:py-10">
        {loadingOverview ? (
          <div className="py-16 text-center space-y-4" role="status" aria-live="polite">
            <div className="w-11 h-11 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin mx-auto" />
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
              Menyiapkan Perpustakaan Digital Al-Qur&apos;an...
            </h2>
            <p className="text-xs text-[#5A6B63] dark:text-[#A9BBB3] max-w-md mx-auto leading-relaxed">
              Memuat indeks 114 surah, 30 juz, 6.236 ayat Rasm Utsmani, terjemahan resmi Kemenag RI, serta
              katalog referensi kitab klasik dari PostgreSQL.
            </p>
          </div>
        ) : overviewError || !overview ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4 max-w-xl mx-auto">
            <div className="w-11 h-11 rounded-full bg-[#5E2430]/10 dark:bg-[#5E2430]/40 text-[#5E2430] dark:text-[#F6C8D1] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#063D30] dark:text-white">
              Koneksi Data Terkendala
            </h2>
            <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD] leading-relaxed">
              {overviewError || 'Gagal memuat korpus Al-Qur\'an dari PostgreSQL.'}
            </p>
            {overviewErrorCode && (
              <p className="text-xs font-mono-data text-[#7A6438] dark:text-[#C7A56B]">
                Kode Diagnostik: {overviewErrorCode}
              </p>
            )}
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loadingOverview}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#063D30] hover:bg-[#0A5745] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>Coba Muat Ulang</span>
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView overview={overview} onNavigate={handleNavigate} />
            )}
            {activeTab === 'surahs' && (
              <SurahExplorerView surahs={overview.surahsSummary} onNavigate={handleNavigate} />
            )}
            {activeTab === 'surah-detail' && (
              <SurahDetailView surahId={activeSurahId} onNavigate={handleNavigate} />
            )}
            {activeTab === 'verse' && (
              <VerseDissectionView
                verseKey={activeVerseKey}
                surahs={overview.surahsSummary}
                searchHighlightQuery={verseHighlightQuery}
                onBackToSearch={
                  cameFromSearch
                    ? () => handleNavigate('statistics', { query: searchQuery })
                    : undefined
                }
                onNavigate={handleNavigate}
              />
            )}
            {(activeTab === 'history' || activeTab === 'makkiyah') && (
              <HistoryAndMakkiyahView
                mode={activeTab}
                surahs={overview.surahsSummary}
                onNavigate={handleNavigate}
              />
            )}
            {(activeTab === 'ulum' || activeTab === 'mushaf' || activeTab === 'references') && (
              <UlumAndReferencesView mode={activeTab} onNavigate={handleNavigate} />
            )}
            {(activeTab === 'themes' || activeTab === 'stories') && (
              <ThemesAndStoriesView mode={activeTab} onNavigate={handleNavigate} />
            )}
            {(activeTab === 'munasabah' || activeTab === 'statistics') && (
              <MunasabahAndStatsView
                mode={activeTab}
                initialQuery={searchQuery}
                overview={overview}
                onNavigate={handleNavigate}
              />
            )}
            {(activeTab === 'workspace' || activeTab === 'admin') && (
              <WorkspaceAndAdminView mode={activeTab} onNavigate={handleNavigate} />
            )}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      {!readingMode && (
        <footer className="border-t border-[#D8D0C0] dark:border-[#124538] py-8 mt-12 no-print">
          <div className="max-w-[1360px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5A6B63] dark:text-[#9CB0A7]">
            <div className="flex items-center gap-2 min-w-0 flex-1 max-w-xl">
              <span className="font-display text-base font-semibold text-[#063D30] dark:text-[#C7A56B] whitespace-nowrap shrink-0">
                Al-Qur&apos;an Intelligence
              </span>
              <span aria-hidden="true">·</span>
              <div className="dashboard-marquee-container dashboard-marquee-mask overflow-hidden flex-1 min-w-0">
                <span className="dashboard-marquee-track dashboard-marquee-track-slow whitespace-nowrap">
                  <span className="inline-flex items-center gap-5 pr-5">
                    <span className="emerald-gold-text-light font-medium">
                      The Complete Digital Qur&apos;an Knowledge Library · 114 Surah · 6.236 Ayat Terverifikasi
                    </span>
                    <span aria-hidden="true" className="text-[#C7A56B]">✦</span>
                  </span>
                  <span aria-hidden="true" className="dashboard-marquee-clone inline-flex items-center gap-5 pr-5">
                    <span className="emerald-gold-text-light font-medium">
                      The Complete Digital Qur&apos;an Knowledge Library · 114 Surah · 6.236 Ayat Terverifikasi
                    </span>
                    <span className="text-[#C7A56B]">✦</span>
                  </span>
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => handleNavigate('references')}
                className="hover:underline cursor-pointer"
              >
                Perpustakaan Referensi &amp; Lisensi
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('mushaf')}
                className="hover:underline cursor-pointer"
              >
                Edisi Mushaf
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="hover:underline cursor-pointer"
              >
                Kontrol Editorial
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
