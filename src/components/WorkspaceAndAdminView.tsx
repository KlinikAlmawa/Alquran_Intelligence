import React, { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { WorkspaceTab } from '../types/quran';

interface SubmissionItem {
  id: number;
  entityType: string;
  entityKey: string;
  title: string;
  proposedContent: { text?: string };
  sourceCitation: string;
  workflowStatus: string;
  submittedByEmail: string;
  reviewNote: string | null;
  updatedAt: string;
}

interface AuditLogItem {
  id: number;
  entityType: string;
  entityKey: string;
  previousStatus: string | null;
  newStatus: string;
  reviewerEmail: string;
  reviewerRole: string;
  changeSummary: string;
  sourceVerified: string | null;
  createdAt: string;
}

interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
}

const ARABIC_INDONESIAN_GLOSSARY = [
  { term: 'Wahy (الوحي)', meaning: 'Pemberitahuan Allah kepada para nabi secara cepat dan tersembunyi (wahyu langsung, di balik tabir, atau melalui Jibril).' },
  { term: 'Asbabun Nuzul (أسباب النزول)', meaning: 'Peristiwa atau pertanyaan historis yang melatarbelakangi turunnya suatu ayat berdasar riwayat sahih.' },
  { term: 'Munasabah (المناسبة)', meaning: 'Keterkaitan dan keserasian makna logis antarayat dan antarsurah dalam susunan mushaf.' },
  { term: 'Muhkam & Mutasyabih', meaning: 'Ayat yang maknanya tegas dan jelas (muhkam) vs ayat yang mengandung beberapa kemungkinan penafsiran atau hakikatnya diserahkan kepada Allah (mutasyabih).' },
  { term: 'Nasikh & Mansukh', meaning: 'Dalil syar\'i yang datang kemudian untuk mengganti hukum dalil sebelumnya dalam pentahapan syariat.' },
  { term: 'Rasm Utsmani', meaning: 'Kaidah penulisan huruf Al-Qur\'an yang disepakati panitia Mushaf Imam pada masa Khalifah Utsman bin Affan.' },
  { term: 'Qira\'at Mutawatirah', meaning: 'Ragam pelafalan Al-Qur\'an yang diriwayatkan oleh sanad sahih dari Nabi ﷺ secara berkesinambungan dan sesuai Rasm Utsmani serta kaidah Arab.' },
  { term: 'I\'rab (الإعراب)', meaning: 'Perubahan harakat atau tanda akhir kata Arab sesuai fungsi sintaksis (marfu\', manshub, majrur, majzum).' },
];

interface WorkspaceAndAdminProps {
  mode: 'workspace' | 'admin';
  onNavigate: (tab: WorkspaceTab, payload?: { surahId?: number; verseKey?: string }) => void;
}

export const WorkspaceAndAdminView: React.FC<WorkspaceAndAdminProps> = ({ mode, onNavigate }) => {
  const {
    firebaseUser,
    dbUser,
    signInWithGoogle,
    getIdToken,
    bookmarks,
    notes,
    progress,
    toggleBookmark,
    deleteNote,
  } = useAuth();

  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Submission Form
  const [entityType, setEntityType] = useState('tafsir');
  const [entityKey, setEntityKey] = useState('2:255');
  const [title, setTitle] = useState('');
  const [proposedText, setProposedText] = useState('');
  const [sourceCitation, setSourceCitation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAdminOverview = async () => {
    setLoadingAdmin(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const d = await res.json();
        setSubmissions(d.submissions || []);
        setAuditLogs(d.auditLogs || []);
        setAdminUsers(d.users || []);
      }
    } finally {
      setLoadingAdmin(false);
    }
  };

  useEffect(() => {
    if (mode === 'admin') {
      loadAdminOverview();
    }
  }, [mode]);

  const handleSubmitDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const token = await getIdToken();
    if (!token) {
      await signInWithGoogle();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ entityType, entityKey, title, proposedText, sourceCitation }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || 'Gagal mengirim pengajuan.');
      } else {
        setTitle('');
        setProposedText('');
        setSourceCitation('');
        setFeedback('Draf berhasil dikirim dengan status DRAFT untuk ditinjau dewan editor.');
        await loadAdminOverview();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (id: number, nextStatus: string) => {
    setFeedback(null);
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(`/api/admin/submissions/${id}/transition`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ nextStatus, reviewNote: `Diubah menjadi ${nextStatus}` }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || 'Gagal mengubah status.');
    } else {
      await loadAdminOverview();
    }
  };

  const handleRoleChange = async (uid: string, role: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(uid)}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role }),
    });
    if (res.ok) {
      await loadAdminOverview();
    } else {
      const j = await res.json();
      setFeedback(j.error || 'Gagal memperbarui role.');
    }
  };

  const jewelPalette = [
    {
      card: 'bg-[#063D30] dark:bg-[#042E24] border-[#72C2A8]/45',
      title: 'text-[#F5DFB3]',
      body: 'text-[#E4EDE9]',
    },
    {
      card: 'bg-[#143658] dark:bg-[#102B47] border-[#78A6D8]/45',
      title: 'text-[#B8D7F7]',
      body: 'text-[#EAF2FA]',
    },
    {
      card: 'bg-[#5A3E1B] dark:bg-[#493215] border-[#E0BE7F]/45',
      title: 'text-[#F5DFB3]',
      body: 'text-[#EFE1C6]',
    },
    {
      card: 'bg-[#0F464B] dark:bg-[#0B373B] border-[#6CC2C7]/45',
      title: 'text-[#B5ECEF]',
      body: 'text-[#D4F0F2]',
    },
    {
      card: 'bg-[#54212D] dark:bg-[#431923] border-[#D994A2]/45',
      title: 'text-[#F6C8D1]',
      body: 'text-[#F2D9DF]',
    },
    {
      card: 'bg-[#252B54] dark:bg-[#1C2142] border-[#969CE0]/45',
      title: 'text-[#CFD3FA]',
      body: 'text-[#E0E3FA]',
    },
  ];

  // BAGIAN 18: RUANG BELAJAR PRIBADI & GLOSARIUM
  if (mode === 'workspace') {
    return (
      <div className="space-y-8">
        <div className="bg-gradient-to-br from-[#063D30] via-[#0A4A3B] to-[#143658] border border-[#C7A56B]/45 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#E5C384]">
              Ruang Riset &amp; Belajar Pribadi
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-1.5">
              Bookmark, Catatan Tadabbur &amp; Glosarium
            </h1>
          </div>
          {!firebaseUser && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-4 py-2.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Masuk dengan Google untuk Sinkronisasi Cloud SQL
            </button>
          )}
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Bookmarks */}
          <div className="bg-[#063D30] dark:bg-[#042E24] border border-[#72C2A8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Ayat Tersimpan ({bookmarks.length})
            </h2>
            {!firebaseUser ? (
              <p className="text-xs text-[#CFE0D9] leading-relaxed">
                Masuk terlebih dahulu untuk melihat daftar ayat yang Anda simpan.
              </p>
            ) : bookmarks.length === 0 ? (
              <p className="text-xs text-[#CFE0D9] leading-relaxed">
                Belum ada ayat yang ditandai. Klik tombol Bookmark pada halaman Surah atau Bedah Ayat.
              </p>
            ) : (
              <div className="space-y-2">
                {bookmarks.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl bg-[#032A21]/85 border border-[#72C2A8]/30 flex items-center justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate('verse', { verseKey: b.verseKey })}
                      className="font-mono-data font-semibold text-[#F5DFB3] hover:text-white hover:underline cursor-pointer"
                    >
                      {b.label || `QS. ${b.verseKey}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(b.verseKey)}
                      className="text-[#CFE0D9] hover:text-red-300 cursor-pointer"
                      title="Hapus bookmark"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Personal Notes */}
          <div className="bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Catatan Pribadi ({notes.length})
            </h2>
            {!firebaseUser ? (
              <p className="text-xs text-[#CCE0F5] leading-relaxed">
                Catatan pribadi Anda tersimpan aman per akun di PostgreSQL.
              </p>
            ) : notes.length === 0 ? (
              <p className="text-xs text-[#CCE0F5] leading-relaxed">
                Belum ada catatan. Tambahkan catatan pada tab &ldquo;Pelajaran &amp; Catatan&rdquo; di Bedah Ayat.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl bg-[#0C223A]/85 border border-[#78A6D8]/30 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onNavigate('verse', { verseKey: n.verseKey })}
                        className="font-mono-data font-semibold text-[#F5DFB3] hover:text-white underline cursor-pointer"
                      >
                        QS. {n.verseKey} · {n.noteType}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNote(n.id)}
                        className="text-[#CCE0F5] hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-white">{n.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Learning Progress */}
          <div className="bg-[#5A3E1B] dark:bg-[#493215] border border-[#E0BE7F]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              Riwayat Belajar ({progress.length})
            </h2>
            {!firebaseUser ? (
              <p className="text-xs text-[#EFE1C6] leading-relaxed">
                Riwayat bedah ayat dan skor kuis Ulumul Qur&apos;an tercatat otomatis setelah masuk.
              </p>
            ) : progress.length === 0 ? (
              <p className="text-xs text-[#EFE1C6] leading-relaxed">
                Mulai bedah ayat atau ikuti kuis Ulumul Qur&apos;an untuk mencatat progres Anda.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {progress.slice(0, 20).map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-[#3A270F]/85 border border-[#E0BE7F]/30 flex items-center justify-between text-xs"
                  >
                    <span className="text-[#F8F5EC]">
                      <strong className="uppercase text-[#F5DFB3]">{p.moduleType}</strong> ·{' '}
                      {p.itemKey}
                    </span>
                    {p.score !== null && (
                      <span className="font-mono-data font-semibold text-[#FFE8BC]">
                        Skor {p.score}%
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Arabic-Indonesian Glossary */}
        <section className="bg-[#0F464B] dark:bg-[#0B373B] border border-[#6CC2C7]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Glosarium Istilah Ulumul Qur&apos;an Arab–Indonesia
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ARABIC_INDONESIAN_GLOSSARY.map((g, idx) => {
              const tone = jewelPalette[idx % jewelPalette.length];
              return (
                <div
                  key={g.term}
                  className={`p-4 rounded-xl border text-xs space-y-1.5 ${tone.card}`}
                >
                  <div className={`font-semibold text-sm ${tone.title}`}>{g.term}</div>
                  <p className={`leading-relaxed ${tone.body}`}>{g.meaning}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // BAGIAN 17: ADMINISTRATOR & EDITORIAL CONTROL PANEL
  const isEditorial =
    dbUser &&
    ['super_admin', 'editor_quran', 'editor_tafsir', 'reviewer_arabic', 'reviewer_hadith'].includes(
      dbUser.role
    );

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-br from-[#1C2747] via-[#143658] to-[#063D30] border border-[#C7A56B]/50 text-[#F8F5EC] rounded-2xl p-6 lg:p-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#E5C384]">
            Tata Kelola Ilmiah · Alur Verifikasi Ketat
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-semibold text-white mt-1.5">
            Panel Administrator &amp; Kontrol Editorial
          </h1>
          <p className="text-sm text-[#E5DEC9] mt-2.5 max-w-3xl leading-relaxed">
            Alur verifikasi wajib: <strong className="text-[#F5DFB3]">DRAFT → REVIEW → VERIFIED → PUBLISHED</strong>. Tidak ada konten
            ilmiah, tafsir, asbabun nuzul, atau analisis bahasa yang dapat berstatus Verified tanpa pemeriksaan
            reviewer dan sitasi kitab yang dapat ditelusuri.
          </p>
        </div>

        {dbUser ? (
          <div className="p-3.5 rounded-xl bg-[#032A21]/85 border border-[#C7A56B]/35 text-xs text-right">
            <div className="font-semibold text-[#F5DFB3]">
              <ShieldCheck className="w-4 h-4 inline mr-1" />
              Akun Aktif: {dbUser.email}
            </div>
            <div className="font-mono-data text-[#CFE0D9] mt-0.5">
              Peran RBAC: {dbUser.role}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Masuk untuk Mengakses Panel Editorial
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-[#063D30] border border-[#C7A56B]/50 text-white text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#F5DFB3]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Submission Form (Always starts as DRAFT) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#063D30] dark:bg-[#042E24] border border-[#72C2A8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Ajukan Draf Entri Ilmiah Baru
          </h2>
          <p className="text-xs text-[#CFE0D9]">
            Setiap pengajuan baru otomatis berstatus <strong className="text-[#F5DFB3]">DRAFT</strong> dan wajib mencantumkan kitab rujukan.
          </p>

          <form onSubmit={handleSubmitDraft} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#F5DFB3] mb-1">Jenis Entri</label>
                <select
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#032A21] border border-[#72C2A8]/40 text-white"
                >
                  <option value="tafsir">Entri Tafsir</option>
                  <option value="asbab_nuzul">Riwayat Asbabun Nuzul</option>
                  <option value="Arabic_analysis">Analisis Nahwu/Balaghah</option>
                  <option value="reference">Referensi Kitab</option>
                  <option value="hadith">Verifikasi Hadis Keutamaan</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#F5DFB3] mb-1">Kunci Ayat / Entitas</label>
                <input
                  type="text"
                  value={entityKey}
                  onChange={(e) => setEntityKey(e.target.value)}
                  placeholder="mis. 2:255"
                  required
                  className="w-full px-3 py-2 rounded-lg bg-[#032A21] border border-[#72C2A8]/40 text-white placeholder:text-[#9CB8AE] font-mono-data"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#F5DFB3] mb-1">Judul Kajian / Koreksi</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="mis. Analisis I'rab Al-Hayyu Al-Qayyum pada Ayat Kursi"
                required
                className="w-full px-3 py-2 rounded-lg bg-[#032A21] border border-[#72C2A8]/40 text-white placeholder:text-[#9CB8AE]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#F5DFB3] mb-1">Isi Materi Ilmiah</label>
              <textarea
                rows={4}
                value={proposedText}
                onChange={(e) => setProposedText(e.target.value)}
                placeholder="Tuliskan penjelasan atau kutipan kitab yang telah diperiksa..."
                required
                className="w-full px-3 py-2 rounded-lg bg-[#032A21] border border-[#72C2A8]/40 text-white placeholder:text-[#9CB8AE]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#F5DFB3] mb-1">Sitasi Kitab, Jilid &amp; Halaman (Wajib)</label>
              <input
                type="text"
                value={sourceCitation}
                onChange={(e) => setSourceCitation(e.target.value)}
                placeholder="mis. Tafsir Ibnu Katsir, Dar Thaybah, Jilid 1, hlm. 678"
                required
                className="w-full px-3 py-2 rounded-lg bg-[#032A21] border border-[#72C2A8]/40 text-white placeholder:text-[#9CB8AE]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#C7A56B] hover:bg-[#DFB76E] text-[#022C22] font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Mengirim Draf...' : 'Kirim sebagai DRAFT'}
            </button>
          </form>
        </div>

        {/* Editorial Queue & Transitions */}
        <div className="lg:col-span-7 bg-[#143658] dark:bg-[#102B47] border border-[#78A6D8]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Antrean Verifikasi Editorial ({submissions.length})
          </h2>

          {loadingAdmin ? (
            <div className="h-32 rounded-xl bg-[#0C223A] animate-pulse" />
          ) : submissions.length === 0 ? (
            <p className="text-xs text-[#CCE0F5] leading-relaxed">
              Belum ada pengajuan editorial baru. Seluruh korpus dasar (114 surah &amp; 6.236 ayat) telah
              termuat dengan status VERIFIED dari dataset terotorisasi.
            </p>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-4 rounded-xl bg-[#0C223A]/85 border border-[#78A6D8]/30 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {sub.title} ({sub.entityType} · {sub.entityKey})
                    </span>
                    <span className="font-mono-data font-semibold text-[#F5DFB3]">
                      {sub.workflowStatus}
                    </span>
                  </div>
                  <p className="text-[#EAF2FA]">{sub.proposedContent?.text}</p>
                  <div className="text-[11px] font-mono-data text-[#B8D7F7]">
                    Sitasi: {sub.sourceCitation} · Pengaju: {sub.submittedByEmail}
                  </div>
                  {isEditorial && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {sub.workflowStatus === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => handleTransition(sub.id, 'REVIEW')}
                          className="px-3 py-1 rounded bg-[#063D30] border border-[#72C2A8]/45 text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Ajukan ke REVIEW
                        </button>
                      )}
                      {sub.workflowStatus === 'REVIEW' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTransition(sub.id, 'VERIFIED')}
                            className="px-3 py-1 rounded bg-[#063D30] border border-[#72C2A8] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Tetapkan VERIFIED
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTransition(sub.id, 'DRAFT')}
                            className="px-3 py-1 rounded bg-[#54212D] border border-[#D994A2]/45 text-[#F6C8D1] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Kembalikan ke DRAFT
                          </button>
                        </>
                      )}
                      {sub.workflowStatus === 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => handleTransition(sub.id, 'PUBLISHED')}
                          className="px-3 py-1 rounded bg-[#C7A56B] text-[#022C22] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Terbitkan (PUBLISHED)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* RBAC Role Management & Verification Audit Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#5A3E1B] dark:bg-[#493215] border border-[#E0BE7F]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Hak Akses Dewan Editorial (RBAC)
          </h2>
          {adminUsers.length === 0 ? (
            <p className="text-xs text-[#EFE1C6] leading-relaxed">
              Pengguna pertama yang masuk dengan Google secara otomatis ditetapkan sebagai Super Admin.
            </p>
          ) : (
            <div className="space-y-2">
              {adminUsers.map((u) => (
                <div
                  key={u.uid}
                  className="p-3 rounded-xl bg-[#3A270F]/85 border border-[#E0BE7F]/30 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{u.displayName || u.email}</div>
                    <div className="text-[11px] text-[#F0D9AA] truncate">{u.email}</div>
                  </div>
                  {dbUser?.role === 'super_admin' ? (
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.uid, e.target.value)}
                      className="px-2 py-1 rounded bg-[#5A3E1B] border border-[#E0BE7F]/50 text-xs text-white"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="editor_quran">Editor Al-Qur&apos;an</option>
                      <option value="editor_tafsir">Editor Tafsir</option>
                      <option value="reviewer_arabic">Reviewer Bahasa Arab</option>
                      <option value="reviewer_hadith">Reviewer Hadis</option>
                      <option value="researcher">Peneliti</option>
                      <option value="user">Pengguna Umum</option>
                    </select>
                  ) : (
                    <span className="font-mono-data text-[#F5DFB3]">{u.role}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-[#252B54] dark:bg-[#1C2142] border border-[#969CE0]/45 text-[#F8F5EC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Riwayat Audit Verifikasi (Verification Log)
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#D6DAFA] leading-relaxed">
              Setiap pengajuan atau perubahan status verifikasi akan tercatat secara permanen di sini.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-[#171B38]/85 border border-[#969CE0]/30 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between font-mono-data">
                    <span className="text-[#F5DFB3]">
                      {log.entityType} · {log.entityKey}
                    </span>
                    <span className="text-[#CFD3FA]">
                      {log.previousStatus ? `${log.previousStatus} → ` : ''}
                      {log.newStatus}
                    </span>
                  </div>
                  <div className="text-white">{log.changeSummary}</div>
                  <div className="text-[11px] text-[#D6DAFA]">
                    Oleh {log.reviewerEmail} ({log.reviewerRole})
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
