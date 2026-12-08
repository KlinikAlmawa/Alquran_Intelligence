import React, { useEffect, useState } from 'react';
import { SurahSummary, WorkspaceTab } from '../types/quran';

interface ChronologyStage {
  id: number;
  orderIndex: number;
  periodPhase: string;
  yearLabel: string;
  title: string;
  arabicTitle: string | null;
  summary: string;
  historicalDetails: string;
  keyVerses: string[];
  keyFigures: string[];
  location: string | null;
  primarySources: string[];
}

interface HistoryAndMakkiyahProps {
  mode: 'history' | 'makkiyah';
  surahs: SurahSummary[];
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

const MAKKIYAH_MADANIYAH_EXCEPTIONS = [
  {
    surah: 'QS. Al-An\'am (6)',
    classification: 'Mayoritas Makkiyah',
    exception: 'Ayat 151–153 (dan beberapa ayat lain menurut sebagian ulama) diriwayatkan turun di Madinah atau memiliki riwayat khusus.',
    source: 'Al-Itqan fi Ulum Al-Qur\'an — As-Suyuthi, Jilid 1',
  },
  {
    surah: 'QS. Al-Hajj (22)',
    classification: 'Madaniyah (diperselisihkan)',
    exception: 'Mengandung ayat-ayat Makkiyah dan Madaniyah sekaligus; sebagian ayat turun malam hari, sebagian siang hari, sebagian saat safar dan muqim.',
    source: 'Al-Burhan fi Ulum Al-Qur\'an — Az-Zarkasyi',
  },
  {
    surah: 'QS. Al-Maidah (5:3)',
    classification: 'Madaniyah',
    exception: 'Turun secara geografis di Padang Arafah (kawasan Makkah) pada Haji Wada\' 10 H, tetapi berstatus Madaniyah karena turun sesudah Hijrah.',
    source: 'Shahih Al-Bukhari no. 45 & Mabahits fi Ulum Al-Qur\'an',
  },
  {
    surah: 'Surah Diperselisihkan (Al-Fatihah, Ar-Ra\'d, Ar-Rahman, Ash-Shaff, Al-Muthaffifin, Al-Insan, Al-Zalzalah, Al-Ikhlas)',
    classification: 'Khilaf Mu\'tabar',
    exception: 'Para ulama mencatat perbedaan riwayat sahabat dan tabi\'in mengenai status surah-surah ini antara Makkiyah dan Madaniyah.',
    source: 'Al-Itqan Bab Ma\'rifatil Makki wal Madani',
  },
];

export const HistoryAndMakkiyahView: React.FC<HistoryAndMakkiyahProps> = ({
  mode,
  surahs,
  onNavigate,
}) => {
  const [stages, setStages] = useState<ChronologyStage[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<number>(1);
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHistoryError(null);
    fetch('/api/history', { cache: 'no-store' })
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) {
          throw new Error((body && body.error) || 'Gagal memuat linimasa sejarah wahyu dari PostgreSQL.');
        }
        return body;
      })
      .then((d) => {
        if (!active) return;
        setStages(d.stages || []);
        if (d.stages?.length > 0) setSelectedStageId(d.stages[0].orderIndex);
      })
      .catch((err) => {
        if (!active) return;
        setHistoryError(err.message || 'Gagal memuat data sejarah wahyu.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  if (mode === 'makkiyah') {
    const makkiyahList = surahs.filter((s) => s.revelationType === 'Makkiyah');
    const madaniyahList = surahs.filter((s) => s.revelationType === 'Madaniyah');

    return (
      <div className="space-y-8">
        <div className="border-b border-[#D8D0C0] dark:border-[#124538] pb-6">
          <p className="text-xs uppercase tracking-widest text-[#7A6438] dark:text-[#C7A56B]">
            Ilmu Nuzul &amp; Periodisasi Wahyu
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#063D30] dark:text-white mt-1">
            Klasifikasi Makkiyah dan Madaniyah
          </h1>
          <p className="text-sm text-[#4A5D55] dark:text-[#B5C4BD] mt-2 max-w-3xl">
            Standar utama jumhur ulama menetapkan klasifikasi berdasarkan <strong>waktu turunnya wahyu</strong>:
            Makkiyah adalah yang turun sebelum Hijrah Nabi ﷺ ke Madinah; Madaniyah adalah yang turun sesudah
            Hijrah, meskipun tempat turunnya di sekitar Makkah (seperti Arafah pada Haji Wada&apos;).
          </p>
        </div>

        {/* Two Comparative Columns */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#063D30] dark:bg-[#084C3C] border border-[#C7A56B]/55 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#C7A56B]/30 pb-3">
              <h2 className="font-display text-2xl font-semibold text-white">
                Karakteristik Makkiyah ({makkiyahList.length} Surah)
              </h2>
              <span className="font-arabic-standard text-xl text-[#E5C384]">المكي</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[#E4EDE9]">
              <li>• Peneguhan akidah tauhid, hari kebangkitan, surga, dan neraka.</li>
              <li>• Sering diawali seruan universal <em className="text-[#F5DFB3]">&ldquo;Ya ayyuhan nas&rdquo;</em> (kecuali beberapa pengecualian seperti Al-Hajj).</li>
              <li>• Ayat dan surah cenderung pendek, berirama tegas, dan banyak menggunakan sumpah (aqsam).</li>
              <li>• Memuat kisah para nabi terdahulu dan umat yang binasa untuk meneguhkan hati Rasulullah ﷺ.</li>
              <li>• Setiap surah yang memiliki lafaz <em className="text-[#F5DFB3]">&ldquo;Kalla&rdquo;</em> (33 kali dalam 15 surah) adalah Makkiyah.</li>
              <li>• Setiap surah yang diawali huruf muqaththa&apos;ah adalah Makkiyah, kecuali Al-Baqarah dan Ali &apos;Imran (serta khilaf pada Ar-Ra&apos;d).</li>
            </ul>
          </div>

          <div className="bg-[#143658] dark:bg-[#19426B] border border-[#78A6D8]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#78A6D8]/30 pb-3">
              <h2 className="font-display text-2xl font-semibold text-white">
                Karakteristik Madaniyah ({madaniyahList.length} Surah)
              </h2>
              <span className="font-arabic-standard text-xl text-[#F0D39A]">المدني</span>
            </div>
            <ul className="space-y-2.5 text-sm text-[#DCEAF7]">
              <li>• Penetapan hukum syariat terperinci: ibadah, muamalah, munakahat, waris, hudud, dan tata negara.</li>
              <li>• Banyak diawali seruan khusus <em className="text-[#F5DFB3]">&ldquo;Ya ayyuhalladzina amanu&rdquo;</em> (Wahai orang-orang yang beriman).</li>
              <li>• Ayat-ayat cenderung panjang dan argumentatif guna membina masyarakat madani.</li>
              <li>• Membongkar sifat golongan munafik (tidak terdapat munafik di fase Makkah kecuali kisah Al-&apos;Ankabut).</li>
              <li>• Mengatur dialog teologis dan hukum bersama Ahlul Kitab (Yahudi &amp; Nasrani) di Madinah.</li>
              <li>• Mengatur izin dan etika jihad serta perjanjian internasional umat Islam.</li>
            </ul>
          </div>
        </section>

        {/* Pengecualian & Perbedaan Pendapat Ulama */}
        <section className="bg-[#4B2C20] dark:bg-[#3A2118] border border-[#DFB76E]/50 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Ayat &amp; Surah dengan Pengecualian (Istitsna&apos;) serta Perbedaan Pendapat Ulama
          </h2>
          <p className="text-xs text-[#EEDFD6]">
            Klasifikasi sebuah surah tidak selalu berarti 100% ayat di dalamnya turun pada fase yang sama. Literatur klasik mencatat ayat-ayat pengecualian secara cermat.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MAKKIYAH_MADANIYAH_EXCEPTIONS.map((ex) => (
              <div
                key={ex.surah}
                className="p-4 rounded-xl bg-[#341D14]/90 border border-[#DFB76E]/30 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">{ex.surah}</span>
                  <span className="text-[#F5DFB3] font-medium">{ex.classification}</span>
                </div>
                <p className="text-xs text-[#EEDFD6] leading-relaxed">
                  {ex.exception}
                </p>
                <p className="text-[11px] font-mono-data text-[#DFC4B5]">
                  Sumber: {ex.source}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Complete Split Index */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#0F464B] dark:bg-[#0B393E] border border-[#6BC0C5]/45 text-[#F8F5EC] rounded-2xl p-6">
            <h3 className="font-display text-xl font-semibold text-white mb-3">
              Daftar Surah Makkiyah ({makkiyahList.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {makkiyahList.map((s) => (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                  className="px-2.5 py-1 rounded-lg bg-[#063D30] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#C7A56B]/45 text-xs font-medium transition-colors cursor-pointer"
                >
                  {s.number}. {s.nameLatin}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#252B54] dark:bg-[#1C2142] border border-[#9298DC]/45 text-[#F8F5EC] rounded-2xl p-6">
            <h3 className="font-display text-xl font-semibold text-white mb-3">
              Daftar Surah Madaniyah ({madaniyahList.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {madaniyahList.map((s) => (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => onNavigate('surah-detail', { surahId: s.number })}
                  className="px-2.5 py-1 rounded-lg bg-[#5A3E1B] hover:bg-[#C7A56B] text-[#F8F5EC] hover:text-[#022C22] border border-[#E0BE7F]/45 text-xs font-medium transition-colors cursor-pointer"
                >
                  {s.number}. {s.nameLatin}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // History of Revelation View (BAGIAN 5)
  const filteredStages =
    phaseFilter === 'all' ? stages : stages.filter((s) => s.periodPhase === phaseFilter);
  const activeStage = stages.find((s) => s.orderIndex === selectedStageId) || filteredStages[0];

  return (
    <div className="space-y-8">
      {/* Editorial Hero with Hira Horizon Image */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#063D30] text-[#F8F5EC] rounded-2xl p-8 border border-[#C7A56B]/30 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#C7A56B]">
              Tarikh Nuzulul Qur&apos;an &amp; Kodifikasi Mushaf
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-2">
              Sejarah Turunnya Al-Qur&apos;an (23 Tahun Pewahyuan hingga Mushaf Utsmani)
            </h1>
            <p className="text-sm text-[#DFD8CA] leading-relaxed mt-3">
              Telusuri linimasa historis dari kondisi masyarakat Makkah pra-Islam, Gua Hira (QS. Al-&apos;Alaq
              1–5), masa jeda wahyu, dakwah Makkah, hijrah ke Habasyah &amp; Madinah, hingga pengumpulan
              mushaf masa Abu Bakar dan kodifikasi resmi masa Utsman bin Affan.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-6">
            {['all', 'Pra-Kenabian', 'Periode Makkah', 'Periode Madinah', 'Kodifikasi Mushaf'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPhaseFilter(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  phaseFilter === p
                    ? 'bg-[#C7A56B] text-[#022C22] font-semibold'
                    : 'bg-[#022C22] text-[#E4DFD3] hover:text-white'
                }`}
              >
                {p === 'all' ? 'Seluruh Era (16 Tahap)' : p}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 panel-image-frame bg-[#022C22] rounded-2xl overflow-hidden border border-[#C7A56B]/30 relative min-h-[240px]">
          <img
            src="/src/assets/images/hira_revelation_horizon_1796714799463.jpg"
            alt="Panorama pegunungan Makkah saat fajar menyingsing menuju Jabal An-Nur"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover panel-image-glide"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/85 via-transparent to-transparent flex flex-col justify-end p-5">
            <span className="text-xs text-[#C7A56B] uppercase tracking-wider">Makkah Al-Mukarramah</span>
            <p className="text-sm text-white font-medium mt-0.5">
              Permulaan Wahyu di Gua Hira, Jabal An-Nur · Ramadhan ±610 M
            </p>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="py-12 text-center space-y-4" role="status" aria-live="polite">
          <div className="w-9 h-9 border-2 border-[#C7A56B] border-t-[#063D30] rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#4A5D55] dark:text-[#B5C4BD]">Memuat linimasa sejarah pewahyuan dari PostgreSQL...</p>
        </div>
      ) : historyError ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] text-center space-y-4 max-w-lg mx-auto">
          <p className="text-sm text-red-700 dark:text-red-300">{historyError}</p>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="px-4 py-2 rounded-lg bg-[#063D30] text-white text-xs font-semibold cursor-pointer"
          >
            Coba Muat Ulang
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Interactive Chronology Rail */}
          <div className="lg:col-span-5 space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {filteredStages.map((stage) => {
              const isSelected = activeStage?.orderIndex === stage.orderIndex;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStageId(stage.orderIndex)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#063D30] text-white border-[#C7A56B]'
                      : 'bg-white dark:bg-[#042820] border-[#D8D0C0] dark:border-[#124538] hover:border-[#C7A56B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={isSelected ? 'text-[#C7A56B]' : 'text-[#7A6438] dark:text-[#C7A56B]'}>
                      {String(stage.orderIndex).padStart(2, '0')}. {stage.periodPhase}
                    </span>
                    <span className={`font-mono-data ${isSelected ? 'text-[#DFD8CA]' : 'text-[#6B7A73] dark:text-[#9CB0A7]'}`}>
                      {stage.yearLabel}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold mt-1">{stage.title}</h3>
                  <p className={`text-xs mt-1 line-clamp-2 ${isSelected ? 'text-[#DFD8CA]' : 'text-[#5A6B63] dark:text-[#A9BBB3]'}`}>
                    {stage.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Historical Stage Monograph */}
          {activeStage && (
            <div className="lg:col-span-7 bg-white dark:bg-[#042820] border border-[#D8D0C0] dark:border-[#124538] rounded-2xl p-6 lg:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE4D7] dark:border-[#124538] pb-4">
                <div>
                  <span className="text-xs font-mono-data text-[#7A6438] dark:text-[#C7A56B]">
                    Tahap {activeStage.orderIndex} · {activeStage.periodPhase} · {activeStage.yearLabel}
                  </span>
                  <h2 className="font-display text-3xl font-semibold text-[#063D30] dark:text-white mt-1">
                    {activeStage.title}
                  </h2>
                </div>
                {activeStage.arabicTitle && (
                  <span className="font-arabic-standard text-xl text-[#063D30] dark:text-[#C7A56B]">
                    {activeStage.arabicTitle}
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-base text-[#1E2E28] dark:text-[#E4DFD3] leading-relaxed">
                {activeStage.historicalDetails}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]">
                  <span className="text-xs font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Tokoh Kunci
                  </span>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#2A3B34] dark:text-[#DCE5E0]">
                    {activeStage.keyFigures.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#022C22] border border-[#EAE4D7] dark:border-[#124538]">
                  <span className="text-xs font-semibold text-[#7A6438] dark:text-[#C7A56B]">
                    Lokasi Historis &amp; Sumber Primer
                  </span>
                  <p className="text-xs text-[#2A3B34] dark:text-[#DCE5E0] mt-1.5">
                    {activeStage.location || '—'}
                  </p>
                  <p className="text-[11px] font-mono-data text-[#6B7A73] dark:text-[#9CB0A7] mt-2">
                    Sumber: {activeStage.primarySources.join(' · ')}
                  </p>
                </div>
              </div>

              {activeStage.keyVerses.length > 0 && (
                <div className="pt-4 border-t border-[#EAE4D7] dark:border-[#124538]">
                  <span className="text-xs font-semibold text-[#063D30] dark:text-white">
                    Ayat Terkait dalam Fase Ini (Klik untuk Bedah Ayat):
                  </span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {activeStage.keyVerses.map((vk) => (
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
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
