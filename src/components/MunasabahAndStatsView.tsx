import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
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
import { OverviewData, WorkspaceTab } from '../types/quran';
import {
  renderHighlightedArabicVerse,
  renderHighlightedTranslationText,
} from '../utils/quranHighlight';

interface MunasabahEdge {
  id: number;
  sourceVerseKey: string;
  targetVerseKey: string;
  relationshipType: string;
  title: string;
  explanation: string;
  sourceReference: string;
}

interface MunasabahNode {
  verseKey: string;
  textUthmani: string;
  translationId: string;
  revelationType: string;
  surahNameLatin: string;
}

interface SearchMatch {
  verseKey: string;
  surahId: number;
  verseNumber: number;
  textUthmani: string;
  textSimple: string;
  translationId: string;
  translationEn: string | null;
  juzNumber: number;
  pageMadinah: number;
  revelationType: string;
  surahNameLatin: string;
  surahNameArabic: string;
}

interface StatsResponse {
  corpusMetrics: {
    uniqueSurfaceTokens: number;
    totalSurfaceTokens: number;
    hapaxLegomenaSurfaceCount: number;
    averageVersesPerSurah: number;
    longestSurah: { number: number; nameLatin: string; verseCount: number };
    shortestSurah: { number: number; nameLatin: string; verseCount: number };
  };
  topTokens: Array<{ word: string; count: number }>;
  hapaxExamples: string[];
  polysemousWordsCurated: Array<{
    arabic: string;
    meanings: string[];
    source: string;
  }>;
  datasetDisclosure: {
    dataset: string;
    method: string;
  };
}

interface MunasabahAndStatsProps {
  mode: 'munasabah' | 'statistics';
  initialQuery?: string;
  overview: OverviewData;
  onNavigate: (
    tab: WorkspaceTab,
    payload?: { surahId?: number; verseKey?: string; query?: string; fromSearch?: boolean }
  ) => void;
}

const REL_LABELS: Record<string, string> = {
  munasabah_sequential: 'Korelasi Ayat Berurutan',
  tafsir_bil_quran: 'Ayat Menjelaskan Ayat',
  takhsis_bayan: 'Nasakh / Takhsis Hukum',
  thematic_parallel: 'Kesamaan Tema Pokok',
  makki_madani_link: 'Keterkaitan Makkiyah–Madaniyah',
  surah_pair: 'Pasangan Antarsurah',
};

const PRESET_CHIP_STYLES = [
  'bg-[#04362B] border-[#5FE0B7]/45 text-[#B4F7E0] hover:bg-[#064A3B]',
  'bg-[#102B4A] border-[#78A6D8]/45 text-[#C5E0FA] hover:bg-[#163B63]',
  'bg-[#0D3F44] border-[#6CC2C7]/45 text-[#BDF0F3] hover:bg-[#125359]',
  'bg-[#1D234A] border-[#969CE0]/45 text-[#D1D5FA] hover:bg-[#262E5E]',
  'bg-[#4D3314] border-[#E0BE7F]/45 text-[#F8E7BE] hover:bg-[#63421A]',
  'bg-[#4F1D29] border-[#D994A2]/45 text-[#FAD4DC] hover:bg-[#662635]',
];

export const MunasabahAndStatsView: React.FC<MunasabahAndStatsProps> = ({
  mode,
  initialQuery = '',
  overview,
  onNavigate,
}) => {
  // Munasabah state
  const [edges, setEdges] = useState<MunasabahEdge[]>([]);
  const [nodes, setNodes] = useState<MunasabahNode[]>([]);
  const [selectedEdge, setSelectedEdge] = useState<MunasabahEdge | null>(null);
  const [relFilter, setRelFilter] = useState<string>('all');

  // Statistics & Search state
  const [statsData, setStatsData] = useState<StatsResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [executedQuery, setExecutedQuery] = useState(initialQuery);
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchInfo, setSearchInfo] = useState<{ totalMatches: number; note?: string } | null>(null);
  const [visibleSearchCount, setVisibleSearchCount] = useState<number>(200);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const searchSectionRef = useRef<HTMLElement | null>(null);
  const resultsContainerRef = useRef<HTMLDivElement | null>(null);
  const latestSearchIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      fetch('/api/munasabah', { cache: 'no-store' }).then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error((body && body.error) || 'Gagal memuat jaringan munasabah dari PostgreSQL.');
        return body;
      }),
      fetch('/api/statistics', { cache: 'no-store' }).then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error((body && body.error) || 'Gagal menghitung statistik korpus dari PostgreSQL.');
        return body;
      }),
    ])
      .then(([mData, sData]) => {
        if (!active) return;
        setEdges(mData.edges || []);
        setNodes(mData.nodes || []);
        if (mData.edges?.length > 0) setSelectedEdge(mData.edges[0]);
        setStatsData(sData);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.message || 'Gagal memuat data analisis korpus.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const runSearch = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const reqId = ++latestSearchIdRef.current;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { cache: 'no-store' });
      const d = await res.json().catch(() => null);
      if (reqId !== latestSearchIdRef.current) return;
      if (!res.ok) {
        throw new Error((d && d.error) || 'Gagal menjalankan pencarian ayat dari PostgreSQL.');
      }
      const nextResults: SearchMatch[] = d?.results || [];
      setExecutedQuery(trimmed);
      setSearchResults(nextResults);
      setVisibleSearchCount(Math.min(200, Math.max(nextResults.length, 200)));
      setSearchInfo({ totalMatches: d?.totalMatches ?? nextResults.length, note: d?.note });
      requestAnimationFrame(() => {
        resultsContainerRef.current?.scrollTo({ top: 0 });
      });
    } catch (err) {
      if (reqId !== latestSearchIdRef.current) return;
      setSearchError(err instanceof Error ? err.message : 'Gagal menjalankan pencarian ayat.');
    } finally {
      if (reqId === latestSearchIdRef.current) {
        setSearching(false);
      }
    }
  };

  useEffect(() => {
    if (mode === 'statistics' && initialQuery.trim()) {
      setSearchQuery(initialQuery);
      runSearch(initialQuery);
    }
  }, [initialQuery, mode]);

  useEffect(() => {
    if (mode !== 'statistics' || loading) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      if (executedQuery) {
        latestSearchIdRef.current += 1;
        setExecutedQuery('');
        setSearchResults([]);
        setSearchInfo(null);
        setSearchError(null);
        setSearching(false);
      }
      return;
    }
    if (trimmed.length < 2 || trimmed === executedQuery.trim()) return;
    const timer = window.setTimeout(() => {
      runSearch(trimmed);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchQuery, executedQuery, mode, loading]);

  if (loading) {
    return (
      <div className="py-12 text-center space-y-4" role="status" aria-live="polite">
        <div className="w-9 h-9 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#4A5D55] dark:text-[#B5C4BD]">Memuat peta munasabah dan statistik korpus dari PostgreSQL...</p>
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

  // BAGIAN 10: MUNASABAH & HUBUNGAN ANTARAYAT (Interactive SVG Network Graph)
  if (mode === 'munasabah') {
    const visibleEdges =
      relFilter === 'all' ? edges : edges.filter((e) => e.relationshipType === relFilter);
    const activeNodes = nodes.filter((n) =>
      visibleEdges.some((e) => e.sourceVerseKey === n.verseKey || e.targetVerseKey === n.verseKey)
    );

    const width = 760;
    const height = 420;
    const cx = width / 2;
    const cy = height / 2;
    const radius = 155;

    const nodePositions = new Map<string, { x: number; y: number }>();
    activeNodes.forEach((n, idx) => {
      const angle = (idx / Math.max(activeNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
      nodePositions.set(n.verseKey, {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
      });
    });

    const nodeMap = new Map(nodes.map((n) => [n.verseKey, n]));

    const edgeStrokeColors: Record<string, string> = {
      munasabah_sequential: '#5FE0B7',
      tafsir_bil_quran: '#78A6D8',
      takhsis_bayan: '#E0BE7F',
      thematic_parallel: '#6CC2C7',
      makki_madani_link: '#D994A2',
      surah_pair: '#969CE0',
    };

    const listTones = [
      'bg-[#171B38]/90 border-[#969CE0]/30 hover:border-[#C7A56B]',
      'bg-[#0C223A]/90 border-[#78A6D8]/30 hover:border-[#C7A56B]',
      'bg-[#032A21]/90 border-[#72C2A8]/30 hover:border-[#C7A56B]',
    ];

    return (
      <div className="space-y-8">
        <div className="bg-gradient-to-br from-[#063D30] via-[#0F464B] to-[#143658] border border-[#C7A56B]/45 text-[#F8F5EC] rounded-2xl p-6 lg:p-8">
          <p className="text-xs uppercase tracking-widest text-[#E5C384]">
            Ilmu Munasabah &amp; Koherensi Wahyu
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-1.5">
            Peta Jaringan Munasabah Antarayat &amp; Antarsurah
          </h1>
          <p className="text-sm text-[#E5DEC9] mt-2.5 max-w-3xl leading-relaxed">
            Visualisasi hubungan tematik, penafsiran Al-Qur&apos;an bil-Qur&apos;an, korelasi ayat berurutan,
            serta pasangan surah berdasarkan rujukan <em>Nazhm ad-Durar</em> (Al-Biqa&apos;i) dan kitab tafsir
            mu&apos;tabar. Klik garis hubungan untuk membaca penjelasannya.
          </p>
        </div>

        {/* Relationship Filter */}
        <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[#0F464B] dark:bg-[#0B373B] border border-[#6CC2C7]/45">
          <button
            type="button"
            onClick={() => setRelFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              relFilter === 'all'
                ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                : 'bg-[#063D30] border border-[#C7A56B]/30 text-[#DFD8CA] hover:text-white'
            }`}
          >
            Semua Hubungan ({edges.length})
          </button>
          {Object.entries(REL_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setRelFilter(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                relFilter === k
                  ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                  : 'bg-[#063D30] border border-[#C7A56B]/30 text-[#DFD8CA] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Interactive Network Diagram */}
          <div className="lg:col-span-7 bg-gradient-to-br from-[#063D30] via-[#022C22] to-[#0E243B] border border-[#C7A56B]/45 rounded-2xl p-4 overflow-hidden">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
              {/* Edges */}
              {visibleEdges.map((edge) => {
                const p1 = nodePositions.get(edge.sourceVerseKey);
                const p2 = nodePositions.get(edge.targetVerseKey);
                if (!p1 || !p2) return null;
                const isSelected = selectedEdge?.id === edge.id;
                const baseStroke = edgeStrokeColors[edge.relationshipType] || '#5FE0B7';
                return (
                  <g
                    key={edge.id}
                    onClick={() => setSelectedEdge(edge)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={isSelected ? '#F5DFB3' : baseStroke}
                      strokeOpacity={isSelected ? 1 : 0.6}
                      strokeWidth={isSelected ? 3.8 : 1.9}
                      strokeDasharray={edge.relationshipType === 'surah_pair' ? '5 4' : undefined}
                    />
                  </g>
                );
              })}

              {/* Nodes */}
              {activeNodes.map((n) => {
                const pos = nodePositions.get(n.verseKey);
                if (!pos) return null;
                const isEndpoint =
                  selectedEdge?.sourceVerseKey === n.verseKey ||
                  selectedEdge?.targetVerseKey === n.verseKey;
                return (
                  <g
                    key={n.verseKey}
                    onClick={() => {
                      const match = visibleEdges.find(
                        (e) => e.sourceVerseKey === n.verseKey || e.targetVerseKey === n.verseKey
                      );
                      if (match) setSelectedEdge(match);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isEndpoint ? 22 : 17}
                      fill={isEndpoint ? '#C7A56B' : '#143658'}
                      stroke={isEndpoint ? '#F5DFB3' : '#78A6D8'}
                      strokeWidth={1.8}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                      fill={isEndpoint ? '#022C22' : '#F8F5EC'}
                    >
                      {n.verseKey}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-[11px] text-[#DFD8CA] text-center pb-2">
              Klik simpul ayat atau garis penghubung untuk meninjau korelasi dan sumber tafsirnya.
            </p>
          </div>

          {/* Selected Edge Explanation & Edge List */}
          <div className="lg:col-span-5 space-y-5">
            {selectedEdge && (
              <div className="bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
                <div className="text-xs font-semibold text-[#F5DFB3]">
                  {REL_LABELS[selectedEdge.relationshipType] || selectedEdge.relationshipType} ·{' '}
                  QS. {selectedEdge.sourceVerseKey} ↔ QS. {selectedEdge.targetVerseKey}
                </div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  {selectedEdge.title}
                </h2>
                <p className="text-sm text-[#EAF2FA] leading-relaxed">
                  {selectedEdge.explanation}
                </p>

                {[selectedEdge.sourceVerseKey, selectedEdge.targetVerseKey].map((k, idx) => {
                  const vNode = nodeMap.get(k);
                  if (!vNode) return null;
                  return (
                    <div
                      key={k}
                      className={`p-3.5 rounded-xl border space-y-1.5 ${
                        idx === 0
                          ? 'bg-[#063D30]/90 border-[#72C2A8]/40'
                          : 'bg-[#0F464B]/90 border-[#6CC2C7]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-data font-semibold text-[#F5DFB3]">
                          QS. {vNode.surahNameLatin} ({vNode.verseKey})
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate('verse', { verseKey: vNode.verseKey })}
                          className="px-2.5 py-1 rounded-md bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Bedah Ayat →
                        </button>
                      </div>
                      <p className="font-arabic-uthmani text-lg text-right text-white">
                        {vNode.textUthmani}
                      </p>
                      <p className="text-xs text-[#E4EDE9]">{vNode.translationId}</p>
                    </div>
                  );
                })}

                <div className="text-[11px] font-mono-data text-[#B8D7F7]">
                  Sumber: {selectedEdge.sourceReference}
                </div>
              </div>
            )}

            <div className="bg-[#252B54] dark:bg-[#1C2142] border border-[#969CE0]/45 text-[#F8F5EC] rounded-2xl p-4 max-h-60 overflow-y-auto space-y-1.5">
              {visibleEdges.map((e, idx) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEdge(e)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    selectedEdge?.id === e.id
                      ? 'bg-[#C7A56B] text-[#022C22] border-[#F5DFB3] font-semibold'
                      : `${listTones[idx % listTones.length]} text-[#F8F5EC]`
                  }`}
                >
                  <span className="font-mono-data font-semibold">
                    {e.sourceVerseKey} ↔ {e.targetVerseKey}
                  </span>{' '}
                  · {e.title}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // BAGIAN 11: STATISTIK KORPUS & PENCARIAN KATA ARAB / TERJEMAHAN
  return (
    <div className="space-y-8">
      <div className="border-b border-[#D8D0C0] dark:border-[#124538] pb-6">
        <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
          Korpus Digital 6.236 Ayat · Metode Terbuka
        </p>
        <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#063D30] dark:text-white mt-1">
          Statistik Bahasa &amp; Pencarian Kata Al-Qur&apos;an
        </h1>
        <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD] mt-2 max-w-3xl">
          {statsData?.datasetDisclosure.dataset} — {statsData?.datasetDisclosure.method}
        </p>
      </div>

      {/* Arabic & Translation Corpus Search */}
      <section
        ref={searchSectionRef}
        className="bg-gradient-to-br from-[#063D30] via-[#0A4544] to-[#123354] text-[#F8F5EC] rounded-2xl p-6 lg:p-8 border border-[#C7A56B]/45 space-y-5"
      >
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Mesin Pencarian Kata Arab &amp; Terjemahan
          </h2>
          <p className="text-xs text-[#DFD8CA] mt-1">
            Masukkan kata Arab (misal: <span className="font-arabic-standard text-base text-[#F5DFB3]">رحمة</span>,{' '}
            <span className="font-arabic-standard text-base text-[#8EF0CE]">علم</span>,{' '}
            <span className="font-arabic-standard text-base text-[#9CC7F5]">صبر</span>) atau kata kunci bahasa Indonesia/Inggris.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(searchQuery);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#F5DFB3] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ketik kata Arab atau Indonesia (mis. رحمة, sabar, keadilan, 2:255)..."
              className="w-full pl-10 pr-4 py-3 rounded-lg bg-[#022C22]/90 border border-[#C7A56B]/45 text-sm text-white placeholder:text-[#A3B8B0] focus:outline-none focus:border-[#F5DFB3]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-3 rounded-lg bg-[#C7A56B] text-[#022C22] text-sm font-semibold hover:bg-[#DFB76E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {searching ? 'Mencari...' : 'Cari di 6.236 Ayat'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#D4E3DD]">Contoh Pencarian Cepat:</span>
          {['رحمة', 'علم', 'صبر', 'keadilan', 'takwa', 'ibrahim'].map((preset, idx) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setSearchQuery(preset);
                runSearch(preset);
              }}
              className={`px-3 py-1 rounded-lg border font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${PRESET_CHIP_STYLES[idx % PRESET_CHIP_STYLES.length]}`}
            >
              {preset}
            </button>
          ))}
        </div>

        {searching && (
          <div className="pt-4 border-t border-[#C7A56B]/30 flex items-center gap-3 text-xs text-[#F5DFB3]" role="status" aria-live="polite">
            <div className="w-4 h-4 border-2 border-[#C7A56B] border-t-white rounded-full animate-spin shrink-0" />
            <span>Menelusuri korpus 6.236 ayat Al-Qur&apos;an...</span>
          </div>
        )}

        {searchError && !searching && (
          <div className="pt-4 border-t border-[#C7A56B]/30">
            <div className="p-4 rounded-xl bg-[#4F1D29] border border-[#D994A2]/45 text-xs text-[#FAD4DC] flex flex-wrap items-center justify-between gap-3">
              <span>{searchError}</span>
              <button
                type="button"
                onClick={() => runSearch(searchQuery)}
                className="px-3 py-1 rounded-md bg-[#EB9EAD] hover:bg-[#F4B6C3] text-[#2A0D14] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Coba Muat Ulang
              </button>
            </div>
          </div>
        )}

        {searchInfo && !searching && !searchError && (() => {
          const visibleResults = searchResults.slice(0, visibleSearchCount);
          const hasMoreResults = visibleResults.length < searchResults.length;
          return (
            <div className="pt-4 border-t border-[#C7A56B]/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#022C22]/65 border border-[#C7A56B]/30 rounded-xl px-4 py-2.5">
                <span className="font-mono-data font-semibold text-[#F5DFB3] tabular-nums">
                  {hasMoreResults
                    ? `Ditemukan ${searchInfo.totalMatches.toLocaleString('id-ID')} kemunculan ayat · Menampilkan ${visibleResults.length.toLocaleString('id-ID')} ayat`
                    : `Ditemukan ${searchInfo.totalMatches.toLocaleString('id-ID')} kemunculan ayat (seluruh hasil ditampilkan)`}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[#B8D7F7]">{searchInfo.note}</span>
                  {hasMoreResults && (
                    <button
                      type="button"
                      onClick={() => setVisibleSearchCount(searchResults.length)}
                      className="px-3 py-1 rounded-md bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tampilkan Semua ({searchResults.length.toLocaleString('id-ID')})
                    </button>
                  )}
                </div>
              </div>

              {searchResults.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#042820]/80 border border-[#C7A56B]/25 text-xs text-[#DFD8CA]">
                  Tidak ada ayat yang cocok dengan kata kunci <strong className="text-[#F5DFB3]">&ldquo;{executedQuery}&rdquo;</strong>. Coba kata Arab atau istilah terjemahan lainnya.
                </div>
              ) : (
                <div
                  ref={resultsContainerRef}
                  onScroll={(e) => {
                    if (!hasMoreResults) return;
                    const el = e.currentTarget;
                    if (el.scrollHeight - el.scrollTop - el.clientHeight < 360) {
                      setVisibleSearchCount((c) => Math.min(c + 200, searchResults.length));
                    }
                  }}
                  className="max-h-[38rem] overflow-y-auto space-y-2.5 pr-1"
                >
                  {visibleResults.map((m) => {
                    const isExactVerseKey = executedQuery.trim() === m.verseKey;
                    return (
                      <div
                        key={m.verseKey}
                        className="p-4 rounded-xl bg-[#022C22] border border-[#C7A56B]/25 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono-data text-[#C7A56B] tabular-nums">
                            QS. {m.surahNameLatin} (
                            {isExactVerseKey ? (
                              <mark className="bg-emerald-900/70 text-[#FFE45E] font-bold rounded px-1.5 py-0.5 ring-1 ring-[#FFE45E]/70 shadow-[0_0_12px_rgba(255,228,94,0.4)]">
                                {m.verseKey}
                              </mark>
                            ) : (
                              m.verseKey
                            )}
                            ) · Juz {m.juzNumber} · Hal. {m.pageMadinah}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('verse', {
                                verseKey: m.verseKey,
                                query: executedQuery,
                                fromSearch: true,
                              })
                            }
                            className="px-2.5 py-1 rounded bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                          >
                            Bedah Ayat →
                          </button>
                        </div>
                        <p
                          dir="rtl"
                          className="font-arabic-uthmani text-xl lg:text-2xl text-right leading-[2.35] text-white"
                        >
                          {renderHighlightedArabicVerse(m.textUthmani, m.textSimple, executedQuery)}
                        </p>
                        <p className="text-xs lg:text-sm leading-relaxed text-[#DFD8CA]">
                          {renderHighlightedTranslationText(m.translationId, executedQuery)}
                        </p>
                      </div>
                    );
                  })}

                  {hasMoreResults && (
                    <div className="pt-2 pb-1 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleSearchCount((c) => Math.min(c + 200, searchResults.length))
                        }
                        className="px-4 py-2 rounded-lg bg-[#063D30] hover:bg-[#0A5745] border border-[#C7A56B]/45 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Muat 200 Ayat Berikutnya
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleSearchCount(searchResults.length)}
                        className="px-4 py-2 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Tampilkan Semua ({searchResults.length.toLocaleString('id-ID')} Ayat)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* Corpus Metrics Grid */}
      {statsData && (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-[#163A5F] dark:bg-[#1A4673] border border-[#6FA1D6]/45 text-white">
              <div className="text-xs font-medium text-[#B8D7F7]">Token Permukaan Unik</div>
              <div className="font-mono-data text-2xl font-semibold text-white mt-1">
                {statsData.corpusMetrics.uniqueSurfaceTokens.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-[#D5E6F7] mt-1">
                Dari {statsData.corpusMetrics.totalSurfaceTokens.toLocaleString('id-ID')} total token
              </div>
            </div>
            <div className="p-5 rounded-xl bg-[#78531E] dark:bg-[#8A6124] border border-[#E0BE7F]/50 text-white">
              <div className="text-xs font-medium text-[#F5DFB3]">Bentuk Muncul Sekali (Hapax)</div>
              <div className="font-mono-data text-2xl font-semibold text-white mt-1">
                {statsData.corpusMetrics.hapaxLegomenaSurfaceCount.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-[#EFE2C8] mt-1">
                Token permukaan unik frekuensi 1
              </div>
            </div>
            <div className="p-5 rounded-xl bg-[#114B4F] dark:bg-[#165D62] border border-[#6CC2C7]/45 text-white">
              <div className="text-xs font-medium text-[#B5ECEF]">Rata-rata Ayat / Surah</div>
              <div className="font-mono-data text-2xl font-semibold text-white mt-1">
                {statsData.corpusMetrics.averageVersesPerSurah}
              </div>
              <div className="text-[11px] text-[#D4F0F2] mt-1">
                Dari 114 surah mushaf
              </div>
            </div>
            <div className="p-5 rounded-xl bg-[#5E2430] dark:bg-[#702B3A] border border-[#D994A2]/45 text-white">
              <div className="text-xs font-medium text-[#F6C8D1]">Rentang Panjang Surah</div>
              <div className="font-mono-data text-xl font-semibold text-white mt-1">
                {statsData.corpusMetrics.shortestSurah.verseCount} – {statsData.corpusMetrics.longestSurah.verseCount} ayat
              </div>
              <div className="text-[11px] text-[#F2DDE2] mt-1">
                Al-Kawtsar / Al-&apos;Ashr / An-Nashr ↔ Al-Baqarah
              </div>
            </div>
          </section>

          {/* Most Frequent Surface Tokens (Full 1-25) — Full Width Recharts BarChart */}
          <section className="w-full bg-gradient-to-br from-[#14294A] via-[#183358] to-[#0E243B] dark:from-[#0E1E38] dark:via-[#122645] dark:to-[#0A1829] border border-[#C7A56B]/55 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl lg:text-3xl font-semibold text-white">
                  Kata Arab Paling Sering Muncul (Korpus Imla&apos;i)
                </h2>
                <p className="text-xs text-[#C7D7EE] mt-1">
                  Peringkat 1–3 Perunggu Gelap · 4–10 Zamrud Gelap · 11–25 Biru Malam · Klik batang untuk mencari ayat
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-sans">
                <span className="inline-flex items-center gap-1.5 text-[#FDE68A]">
                  <span className="w-3 h-3 rounded-sm bg-[#78350F] border border-[#FDE68A]/60 inline-block" aria-hidden="true" />
                  Top 1–3
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#A7F3D0]">
                  <span className="w-3 h-3 rounded-sm bg-[#064E3B] border border-[#A7F3D0]/60 inline-block" aria-hidden="true" />
                  4–10
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#BFDBFE]">
                  <span className="w-3 h-3 rounded-sm bg-[#1E3A8A] border border-[#BFDBFE]/60 inline-block" aria-hidden="true" />
                  11–25
                </span>
              </div>
            </div>

            {(() => {
              const tokenChartData = statsData.topTokens.slice(0, 25).map((t, i) => ({
                rank: i + 1,
                word: t.word,
                count: t.count,
                countLabel: t.count.toLocaleString('id-ID'),
                tierLabel:
                  i < 3 ? 'Peringkat 1–3' : i < 10 ? 'Peringkat 4–10' : 'Peringkat 11–25',
                fillGrad:
                  i < 3
                    ? 'url(#statBronzeGrad)'
                    : i < 10
                      ? 'url(#statEmeraldGrad)'
                      : 'url(#statNavyGrad)',
              }));
              const maxTokenCount = Math.max(...tokenChartData.map((d) => d.count), 100);
              const yMax = Math.ceil((maxTokenCount * 1.15) / 250) * 250;

              return (
                <div className="w-full rounded-xl bg-[#FBF9F5] border-2 border-[#C7A56B]/60 shadow-inner p-3 sm:p-5 overflow-x-auto">
                  <div style={{ width: '100%', minWidth: '1260px' }} className="h-[430px] md:h-[470px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={tokenChartData}
                        margin={{ top: 34, right: 20, left: 14, bottom: 16 }}
                        barCategoryGap="22%"
                      >
                        <defs>
                          <linearGradient id="statBronzeGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#78350F" />
                            <stop offset="100%" stopColor="#451A03" />
                          </linearGradient>
                          <linearGradient id="statEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#064E3B" />
                            <stop offset="100%" stopColor="#022019" />
                          </linearGradient>
                          <linearGradient id="statNavyGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#1E3A8A" />
                            <stop offset="100%" stopColor="#0F172A" />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="4 4"
                          vertical={false}
                          stroke="rgba(15, 23, 42, 0.14)"
                        />
                        <XAxis
                          dataKey="word"
                          interval={0}
                          height={54}
                          tick={{
                            fontSize: 16,
                            fill: '#0F172A',
                            fontWeight: 700,
                            fontFamily: 'Amiri, Scheherazade New, serif',
                          }}
                          axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                          tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                        />
                        <YAxis
                          domain={[0, yMax]}
                          width={64}
                          tickFormatter={(val: number) => val.toLocaleString('id-ID')}
                          tick={{ fontSize: 13, fill: '#334155', fontWeight: 600 }}
                          axisLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                          tickLine={{ stroke: 'rgba(15, 23, 42, 0.25)' }}
                        />
                        <Tooltip
                          cursor={{ fill: 'rgba(199, 165, 107, 0.18)' }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const item = payload[0].payload as (typeof tokenChartData)[number];
                            return (
                              <div className="rounded-xl bg-[#0F172E] border border-[#C7A56B]/60 px-4 py-3 text-white shadow-xl space-y-1 min-w-[200px]">
                                <div className="flex items-center justify-between gap-3 text-xs font-mono-data text-[#F5DFB3]">
                                  <span>Peringkat #{item.rank}</span>
                                  <span>{item.tierLabel}</span>
                                </div>
                                <div className="font-arabic-standard text-2xl text-white text-right pt-0.5">
                                  {item.word}
                                </div>
                                <div className="pt-1.5 border-t border-white/15 flex items-center justify-between gap-4 text-sm font-mono-data font-bold text-[#F5DFB3]">
                                  <span>Frekuensi:</span>
                                  <span>{item.countLabel} kali</span>
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="count"
                          barSize={32}
                          radius={[7, 7, 0, 0]}
                          isAnimationActive={true}
                          animationDuration={850}
                          animationEasing="ease-out"
                          activeBar={{ stroke: '#C7A56B', strokeWidth: 2, fillOpacity: 0.92 }}
                        >
                          <LabelList
                            dataKey="countLabel"
                            position="top"
                            offset={8}
                            fill="#0F172A"
                            fontSize={13}
                            fontWeight={700}
                            fontFamily="JetBrains Mono, ui-monospace, monospace"
                          />
                          {tokenChartData.map((entry) => (
                            <Cell
                              key={`token-bar-${entry.word}`}
                              fill={entry.fillGrad}
                              className="cursor-pointer transition-opacity hover:opacity-90"
                              onClick={() => {
                                setSearchQuery(entry.word);
                                runSearch(entry.word);
                                searchSectionRef.current?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'start',
                                });
                              }}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })()}
          </section>

          {/* Polysemous Words (Al-Wujuh wan-Nazha'ir) & Hapax */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-white">
                Kata Bermakna Majemuk (Al-Wujuh wan-Nazha&apos;ir)
              </h2>
              <div className="space-y-4">
                {statsData.polysemousWordsCurated.map((pw, idx) => {
                  const cardStyles = [
                    'bg-[#143658]/90 border-[#78A6D8]/40 text-[#DCEAF7]',
                    'bg-[#5A3E1B]/90 border-[#E0BE7F]/40 text-[#EFE1C6]',
                    'bg-[#54212D]/90 border-[#D68E9E]/40 text-[#F4E1E5]',
                  ];
                  const style = cardStyles[idx % cardStyles.length];
                  return (
                    <div
                      key={pw.arabic}
                      className={`p-4 rounded-xl border space-y-1.5 text-xs ${style}`}
                    >
                      <div className="font-arabic-standard text-lg font-semibold text-[#F5DFB3]">
                        {pw.arabic}
                      </div>
                      <ul className="space-y-1">
                        {pw.meanings.map((m) => (
                          <li key={m}>• {m}</li>
                        ))}
                      </ul>
                      <div className="font-mono-data text-[11px] text-[#F5DFB3]/85">
                        Rujukan: {pw.source}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#0F464B] dark:bg-[#0B393E] border border-[#6BC0C5]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-xl font-semibold text-white">
                Contoh Kata Muncul Sekali dalam Bentuk Permukaan
              </h3>
              <div className="flex flex-wrap gap-2">
                {statsData.hapaxExamples.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      setSearchQuery(w);
                      runSearch(w);
                      searchSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="px-3 py-1 rounded-lg bg-[#063D30] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 font-arabic-standard text-base transition-colors cursor-pointer"
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Quick summary check of overview dataset */}
      <div className="text-xs text-[#6B7A73] dark:text-[#9CB0A7]">
        Korpus aktif: {overview.stats.totalSurahs} surah · {overview.stats.totalVerses.toLocaleString('id-ID')} ayat tersinkronisasi di PostgreSQL.
      </div>
    </div>
  );
};
