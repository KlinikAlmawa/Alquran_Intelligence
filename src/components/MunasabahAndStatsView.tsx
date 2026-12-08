import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { OverviewData, WorkspaceTab } from '../types/quran';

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
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

const REL_LABELS: Record<string, string> = {
  munasabah_sequential: 'Korelasi Ayat Berurutan',
  tafsir_bil_quran: 'Ayat Menjelaskan Ayat',
  takhsis_bayan: 'Nasakh / Takhsis Hukum',
  thematic_parallel: 'Kesamaan Tema Pokok',
  makki_madani_link: 'Keterkaitan Makkiyah–Madaniyah',
  surah_pair: 'Pasangan Antarsurah',
};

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
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchInfo, setSearchInfo] = useState<{ totalMatches: number; note?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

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
    if (!q.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setSearchResults(d.results || []);
        setSearchInfo({ totalMatches: d.totalMatches || 0, note: d.note });
      }
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (mode === 'statistics' && initialQuery.trim()) {
      setSearchQuery(initialQuery);
      runSearch(initialQuery);
    }
  }, [initialQuery, mode]);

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
      <section className="bg-[#063D30] text-[#F8F5EC] rounded-2xl p-6 lg:p-8 border border-[#C7A56B]/30 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Mesin Pencarian Kata Arab &amp; Terjemahan
          </h2>
          <p className="text-xs text-[#DFD8CA] mt-1">
            Masukkan kata Arab (misal: <span className="font-arabic-standard text-base">رحمة</span>,{' '}
            <span className="font-arabic-standard text-base">علم</span>,{' '}
            <span className="font-arabic-standard text-base">صبر</span>) atau kata kunci bahasa Indonesia/Inggris.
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
            <Search className="w-4 h-4 text-[#C7A56B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ketik kata Arab atau Indonesia (mis. رحمة, sabar, keadilan, 2:255)..."
              className="w-full pl-10 pr-4 py-3 rounded-lg bg-[#022C22] border border-[#C7A56B]/35 text-sm text-white placeholder:text-[#A3B8B0] focus:outline-none focus:border-[#C7A56B]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-3 rounded-lg bg-[#C7A56B] text-[#022C22] text-sm font-semibold hover:bg-[#D4B680] cursor-pointer whitespace-nowrap shrink-0"
          >
            {searching ? 'Mencari...' : 'Cari di 6.236 Ayat'}
          </button>
        </form>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="text-[#B8C7C1]">Contoh Pencarian Cepat:</span>
          {['رحمة', 'علم', 'صبر', 'keadilan', 'takwa', 'ibrahim'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setSearchQuery(preset);
                runSearch(preset);
              }}
              className="px-2.5 py-1 rounded bg-[#022C22] border border-[#C7A56B]/30 text-[#DFD8CA] hover:border-[#C7A56B] cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>

        {searchInfo && (
          <div className="pt-4 border-t border-[#C7A56B]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono-data text-[#C7A56B]">
                Ditemukan {searchInfo.totalMatches} kemunculan ayat (maks. 60 ditampilkan)
              </span>
              <span className="text-[#B8C7C1]">{searchInfo.note}</span>
            </div>

            {searchResults.length > 0 && (
              <div className="max-h-96 overflow-y-auto space-y-2.5 pr-1">
                {searchResults.map((m) => (
                  <div
                    key={m.verseKey}
                    className="p-4 rounded-xl bg-[#022C22] border border-[#C7A56B]/25 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-data text-[#C7A56B]">
                        QS. {m.surahNameLatin} ({m.verseKey}) · Juz {m.juzNumber} · Hal. {m.pageMadinah}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('verse', { verseKey: m.verseKey })}
                        className="px-2.5 py-1 rounded bg-[#C7A56B] text-[#022C22] font-semibold cursor-pointer"
                      >
                        Bedah Ayat →
                      </button>
                    </div>
                    <p className="font-arabic-uthmani text-xl text-right text-white">{m.textUthmani}</p>
                    <p className="text-xs text-[#DFD8CA]">{m.translationId}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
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

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Most Frequent Surface Tokens (Full 1-25) */}
            <div className="lg:col-span-6 bg-gradient-to-br from-[#14294A] via-[#183358] to-[#0E243B] dark:from-[#0E1E38] dark:via-[#122645] dark:to-[#0A1829] border border-[#C7A56B]/55 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  Kata Arab Paling Sering Muncul (Korpus Imla&apos;i)
                </h2>
                <p className="text-xs text-[#C7D7EE] mt-1">
                  Peringkat 1–3 Puncak Emas · 4–10 Zamrud · 11–25 Lapis · Klik kata untuk mencari ayat
                </p>
              </div>
              <div className="space-y-1.5">
                {statsData.topTokens.slice(0, 25).map((t, i) => {
                  const maxC = statsData.topTokens[0]?.count || 1;
                  const tier =
                    i < 3
                      ? {
                          row: 'bg-[#C7A56B]/15 border-[#C7A56B]/40 hover:bg-[#C7A56B]/25',
                          rank: 'text-[#F5DC9F] font-semibold',
                          bar: 'bg-gradient-to-r from-[#C7A56B] to-[#F5DC9F]',
                          count: 'text-[#F8E7BE]',
                        }
                      : i < 10
                        ? {
                            row: 'bg-[#249E78]/12 border-[#4FD1C5]/20 hover:bg-[#249E78]/25',
                            rank: 'text-[#86EFAC]',
                            bar: 'bg-gradient-to-r from-[#249E78] to-[#5FE0B7]',
                            count: 'text-[#D6F5EA]',
                          }
                        : {
                            row: 'bg-white/[0.04] border-white/10 hover:bg-white/[0.10]',
                            rank: 'text-[#B8D7F7]',
                            bar: 'bg-gradient-to-r from-[#4E8BC4] to-[#8DC4F0]',
                            count: 'text-[#D3DCF2]',
                          };

                  return (
                    <button
                      key={t.word}
                      type="button"
                      onClick={() => {
                        setSearchQuery(t.word);
                        runSearch(t.word);
                      }}
                      className={`w-full grid grid-cols-12 items-center gap-2 text-xs py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${tier.row}`}
                    >
                      <span className={`col-span-1 font-mono-data ${tier.rank}`}>
                        {i + 1}.
                      </span>
                      <span className="col-span-3 font-arabic-standard text-lg leading-none text-right text-white">
                        {t.word}
                      </span>
                      <div className="col-span-6 h-2.5 rounded-full bg-[#091526]/85 overflow-hidden">
                        <div
                          style={{ width: `${(t.count / maxC) * 100}%` }}
                          className={`h-full rounded-full ${tier.bar}`}
                        />
                      </div>
                      <span className={`col-span-2 text-right font-mono-data ${tier.count}`}>
                        {t.count.toLocaleString('id-ID')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Polysemous Words (Al-Wujuh wan-Nazha'ir) & Hapax */}
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-[#063D30] dark:bg-[#042E24] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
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

              <div className="bg-[#0F464B] dark:bg-[#0B393E] border border-[#6BC0C5]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-3">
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
                      }}
                      className="px-3 py-1 rounded-lg bg-[#063D30] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 font-arabic-standard text-base transition-colors cursor-pointer"
                    >
                      {w}
                    </button>
                  ))}
                </div>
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
