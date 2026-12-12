import express from 'express';
import path from 'path';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { checkDatabaseHealth, db, withDbRetry } from './src/db/index.ts';
import {
  bookmarks,
  editorialSubmissions,
  learningProgress,
  mushafEditions,
  personalNotes,
  quranReferences,
  quranStories,
  quranThemes,
  revelationChronology,
  surahs,
  ulumChapters,
  users,
  verificationRecords,
  verseRelationships,
  verses,
  verseThemes,
} from './src/db/schema.ts';
import { type AuthRequest, requireAuth, requireEditorialRole } from './src/middleware/auth.ts';
import { ensureDatabaseSeeded, stripArabicDiacritics } from './src/services/seedService.ts';
import { getFullVerseDissection } from './src/services/quranDetailService.ts';
import { ULUM_QUIZ_BANK } from './src/data/storiesAndMunasabah.ts';

function formatApiError(error: unknown, fallbackMessage: string) {
  const errObj = error as { code?: string; message?: string };
  return {
    error: fallbackMessage,
    code: errObj?.code || 'INTERNAL_DB_ERROR',
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '2mb' }));

  app.use('/api', (req, res, next) => {
    const startedAt = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - startedAt;
      if (res.statusCode >= 500 || durationMs > 2500) {
        console.log(
          `[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`
        );
      }
    });
    next();
  });

  app.get('/api/health', async (_req, res) => {
    const health = await checkDatabaseHealth();
    if (!health.connected) {
      return res.status(503).json({
        ok: false,
        service: 'Al-Qur\'an Intelligence API',
        database: {
          connected: false,
          latencyMs: health.latencyMs,
          errorCode: health.errorCode,
        },
        error: 'Koneksi PostgreSQL sedang tidak tersedia.',
      });
    }
    res.json({
      ok: true,
      service: 'Al-Qur\'an Intelligence API',
      database: {
        connected: true,
        latencyMs: health.latencyMs,
        surahs: health.surahCount,
        verses: health.verseCount,
        juz: health.juzCount,
      },
    });
  });

  // 1. Overview & Dashboard Statistics (BAGIAN 2)
  app.get('/api/overview', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [allSurahs, editions, juzRows] = await withDbRetry(
        () =>
          Promise.all([
            db.select().from(surahs).orderBy(asc(surahs.number)),
            db.select().from(mushafEditions).orderBy(asc(mushafEditions.id)),
            db
              .select({
                juzNumber: verses.juzNumber,
                verseCount: sql<number>`count(*)::int`,
                wordCount: sql<number>`coalesce(sum(${verses.wordCount}), 0)::int`,
              })
              .from(verses)
              .groupBy(verses.juzNumber)
              .orderBy(asc(verses.juzNumber)),
          ]),
        'GET /api/overview'
      );

      const totalVerses = allSurahs.reduce((acc, s) => acc + s.verseCount, 0);
      const totalWords = allSurahs.reduce((acc, s) => acc + s.wordCount, 0);
      const totalLetters = allSurahs.reduce((acc, s) => acc + s.letterCount, 0);
      const makkiyahSurahs = allSurahs.filter((s) => s.revelationType === 'Makkiyah');
      const madaniyahSurahs = allSurahs.filter((s) => s.revelationType === 'Madaniyah');

      const makkiyahVerses = makkiyahSurahs.reduce((acc, s) => acc + s.verseCount, 0);
      const madaniyahVerses = madaniyahSurahs.reduce((acc, s) => acc + s.verseCount, 0);

      res.json({
        stats: {
          totalSurahs: allSurahs.length,
          totalVerses,
          totalJuz: 30,
          totalHizb: 60,
          totalRubu: 240,
          totalPagesMadinah: 604,
          totalWords,
          totalLetters,
          makkiyahSurahCount: makkiyahSurahs.length,
          madaniyahSurahCount: madaniyahSurahs.length,
          makkiyahVerseCount: makkiyahVerses,
          madaniyahVerseCount: madaniyahVerses,
        },
        methodology: {
          verseCounting:
            'Standar hitungan Kufah (Al-Kufi): 6.236 ayat. Perbedaan jumlah ayat pada riwayat lain (Madani Akhir 6.214, Bashrah 6.204, Syami 6.226) disebabkan perbedaan titik pemenggalan fashilah ayat, bukan perbedaan isi teks wahyu.',
          wordTokenization:
            'Tokenisasi spasi teks Rasm Imla\'i sederhana (tanpa menghitung tanda waqaf dan nomor ayat): menghasilkan angka spesifik korpus ini. Metode memisahkan huruf sambung (wawu/fa/ba) menghasilkan jumlah token morfologis yang lebih tinggi (~77.430–77.797 kata dalam literatur).',
          letterCounting:
            'Penghitungan huruf hijaiyah dasar tanpa tanda harakat/tasydid pada teks standar Imla\'i. Literatur klasik juga memiliki variasi hitungan (antara ~320.015 hingga ~340.740 huruf) tergantung perlakuan terhadap alif khanjariyah, hamzah washl, dan rasm uthmani.',
          pageAndLineCount:
            '604 halaman (15 baris/halaman) berlaku khusus untuk Mushaf Madinah (Mujamma\' Al-Malik Fahd) & Mushaf Standar Indonesia Pojok; edisi cetak lain dapat memiliki 488, 559, atau 848 halaman.',
          makkiyahMadaniyahNote:
            `Dataset korpus ini mencatat ${makkiyahSurahs.length} surah Makkiyah dan ${madaniyahSurahs.length} surah Madaniyah (mengikuti konvensi eQuran/Kemenag berdasarkan fase hijrah). Dalam literatur ulumul Qur'an klasik sering juga dijumpai konvensi 86 Makkiyah dan 28 Madaniyah akibat perbedaan pendapat ulama pada surah seperti Ar-Ra'd, Al-Muthaffifin, Al-Insan, Al-Bayyinah, dan Az-Zalzalah, serta adanya pengecualian ayat Madaniyah di dalam surah Makkiyah (atau sebaliknya).`,
        },
        juzDistribution: juzRows,
        surahsSummary: allSurahs.map((s) => ({
          id: s.id,
          number: s.number,
          nameArabic: s.nameArabic,
          nameLatin: s.nameLatin,
          meaningId: s.meaningId,
          verseCount: s.verseCount,
          wordCount: s.wordCount,
          letterCount: s.letterCount,
          revelationType: s.revelationType,
          revelationOrder: s.revelationOrder,
          juzStart: s.juzStart,
          juzEnd: s.juzEnd,
          pageStart: s.pageStart,
          pageEnd: s.pageEnd,
        })),
        mushafEditions: editions,
      });
    } catch (error) {
      console.error('[API] GET /api/overview error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat korpus Al-Qur\'an dari PostgreSQL.'));
    }
  });

  // 2. Surahs Explorer (BAGIAN 3)
  app.get('/api/surahs', async (req, res) => {
    try {
      await ensureDatabaseSeeded();
      const { sort = 'mushaf', type = 'all', juz, q } = req.query as Record<string, string>;

      let rows = await withDbRetry(
        () => db.select().from(surahs).orderBy(asc(surahs.number)),
        'GET /api/surahs'
      );

      if (type === 'Makkiyah' || type === 'Madaniyah') {
        rows = rows.filter((s) => s.revelationType === type);
      }

      if (juz && !Number.isNaN(Number(juz))) {
        const j = Number(juz);
        rows = rows.filter((s) => j >= s.juzStart && j <= s.juzEnd);
      }

      if (q && q.trim()) {
        const term = q.trim().toLowerCase();
        rows = rows.filter(
          (s) =>
            s.nameLatin.toLowerCase().includes(term) ||
            s.meaningId.toLowerCase().includes(term) ||
            s.nameArabic.includes(q.trim()) ||
            String(s.number) === term
        );
      }

      if (sort === 'revelation') {
        rows.sort((a, b) => (a.revelationOrder ?? 999) - (b.revelationOrder ?? 999));
      } else if (sort === 'verses_desc') {
        rows.sort((a, b) => b.verseCount - a.verseCount);
      } else if (sort === 'verses_asc') {
        rows.sort((a, b) => a.verseCount - b.verseCount);
      } else if (sort === 'alpha') {
        rows.sort((a, b) => a.nameLatin.localeCompare(b.nameLatin));
      }

      res.json({ surahs: rows });
    } catch (error) {
      console.error('GET /api/surahs error:', error);
      res.status(500).json({ error: 'Gagal memuat daftar surah.' });
    }
  });

  app.get('/api/surahs/:id', async (req, res) => {
    try {
      await ensureDatabaseSeeded();
      const id = Number(req.params.id);
      if (Number.isNaN(id) || id < 1 || id > 114) {
        return res.status(400).json({ error: 'Nomor surah tidak valid (harus 1–114).' });
      }

      const [surahRows, verseRows] = await withDbRetry(
        () =>
          Promise.all([
            db.select().from(surahs).where(eq(surahs.id, id)).limit(1),
            db.select().from(verses).where(eq(verses.surahId, id)).orderBy(asc(verses.verseNumber)),
          ]),
        `GET /api/surahs/${id}`
      );

      if (surahRows.length === 0) {
        return res.status(404).json({ error: 'Surah tidak ditemukan.' });
      }

      res.json({
        surah: surahRows[0],
        verses: verseRows,
      });
    } catch (error) {
      console.error('[API] GET /api/surahs/:id error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat detail surah dari PostgreSQL.'));
    }
  });

  // 3. Verse Dissection (BAGIAN 4)
  app.get('/api/verses/:key', async (req, res) => {
    try {
      await ensureDatabaseSeeded();
      const key = req.params.key.trim();
      if (!/^\d{1,3}:\d{1,3}$/.test(key)) {
        return res.status(400).json({ error: 'Format kunci ayat tidak valid. Gunakan format surah:ayat, misal 2:255.' });
      }
      const data = await withDbRetry(() => getFullVerseDissection(key), `GET /api/verses/${key}`);
      if (!data) {
        return res.status(404).json({ error: 'Ayat tidak ditemukan.' });
      }
      res.json(data);
    } catch (error) {
      console.error('[API] GET /api/verses/:key error:', error);
      res.status(500).json(formatApiError(error, 'Gagal membedah data ayat dari PostgreSQL.'));
    }
  });

  // 3b. Exact Word-by-Word Qari Audio Timings (Quran.com v4)
  const QARI_TO_QURAN_COM_ID: Record<string, number> = {
    Alafasy_128kbps: 7,
    'Abdurrahmaan_As-Sudais_192kbps': 3,
    Husary_128kbps: 6,
  };
  const audioTimingsCache = new Map<
    string,
    Record<string, { audioUrl: string; segments: Array<[number, number, number]> }>
  >();

  app.get('/api/audio-timings/:surahId', async (req, res) => {
    const surahId = Number(req.params.surahId);
    if (Number.isNaN(surahId) || surahId < 1 || surahId > 114) {
      return res.status(400).json({ error: 'Nomor surah tidak valid (1–114).' });
    }
    const qari = typeof req.query.qari === 'string' ? req.query.qari.trim() : 'Alafasy_128kbps';
    const recitationId = QARI_TO_QURAN_COM_ID[qari] ?? 7;
    const cacheKey = `${surahId}:${recitationId}`;

    if (audioTimingsCache.has(cacheKey)) {
      return res.json({
        surahId,
        qari,
        recitationId,
        timings: audioTimingsCache.get(cacheKey)!,
      });
    }

    try {
      const apiRes = await fetch(
        `https://api.quran.com/api/v4/recitations/${recitationId}/by_chapter/${surahId}?fields=segments&per_page=300`,
        { signal: AbortSignal.timeout(7500) }
      );
      if (!apiRes.ok) {
        return res.json({ surahId, qari, recitationId, timings: {} });
      }
      const json = (await apiRes.json()) as {
        audio_files?: Array<{
          verse_key?: string;
          url?: string;
          segments?: Array<Array<number | string>>;
        }>;
      };

      const timings: Record<
        string,
        { audioUrl: string; segments: Array<[number, number, number]> }
      > = {};

      for (const item of json.audio_files || []) {
        if (!item.verse_key || !item.url) continue;
        const normalizedUrl =
          item.url.startsWith('http://') || item.url.startsWith('https://')
            ? item.url
            : item.url.startsWith('//')
              ? `https:${item.url}`
              : `https://verses.quran.com/${item.url.replace(/^\/+/, '')}`;

        const parsedSegments: Array<[number, number, number]> = [];
        for (const rawSeg of item.segments || []) {
          if (rawSeg.length >= 4) {
            const wordPos = Number(rawSeg[1]);
            const startMs = Number(rawSeg[2]);
            const endMs = Number(rawSeg[3]);
            if (Number.isFinite(wordPos) && Number.isFinite(startMs) && Number.isFinite(endMs) && wordPos >= 1) {
              parsedSegments.push([wordPos, startMs, endMs]);
            }
          } else if (rawSeg.length === 3) {
            const wordPos = Number(rawSeg[0]);
            const startMs = Number(rawSeg[1]);
            const endMs = Number(rawSeg[2]);
            if (Number.isFinite(wordPos) && Number.isFinite(startMs) && Number.isFinite(endMs) && wordPos >= 1) {
              parsedSegments.push([wordPos, startMs, endMs]);
            }
          }
        }
        parsedSegments.sort((a, b) => a[1] - b[1]);
        timings[item.verse_key] = {
          audioUrl: normalizedUrl,
          segments: parsedSegments,
        };
      }

      if (Object.keys(timings).length > 0) {
        audioTimingsCache.set(cacheKey, timings);
      }

      res.json({ surahId, qari, recitationId, timings });
    } catch (error) {
      console.error(`[API] GET /api/audio-timings/${surahId} error:`, error);
      res.json({ surahId, qari, recitationId, timings: {} });
    }
  });

  // 4. Corpus Search & Statistics (BAGIAN 11 & 18)
  app.get('/api/search', async (req, res) => {
    try {
      await ensureDatabaseSeeded();
      const q = String(req.query.q || '').trim();
      const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : null;
      const explicitLimit =
        rawLimit !== null && Number.isFinite(rawLimit) && rawLimit > 0
          ? Math.min(Math.floor(rawLimit), 6236)
          : null;

      if (!q) {
        return res.json({ query: '', totalMatches: 0, results: [] });
      }

      const isArabic = /[\u0600-\u06FF]/.test(q);
      const cleanQ = isArabic ? stripArabicDiacritics(q).replace(/\s+/g, ' ') : q;

      const matched = await withDbRetry(
        () => {
          const baseQuery = db
            .select({
              verseKey: verses.verseKey,
              surahId: verses.surahId,
              verseNumber: verses.verseNumber,
              textUthmani: verses.textUthmani,
              textSimple: verses.textSimple,
              translationId: verses.translationId,
              translationEn: verses.translationEn,
              juzNumber: verses.juzNumber,
              pageMadinah: verses.pageMadinah,
              revelationType: verses.revelationType,
              surahNameLatin: surahs.nameLatin,
              surahNameArabic: surahs.nameArabic,
            })
            .from(verses)
            .innerJoin(surahs, eq(verses.surahId, surahs.id))
            .where(
              isArabic
                ? ilike(verses.textClean, `%${cleanQ}%`)
                : or(
                    ilike(verses.translationId, `%${cleanQ}%`),
                    ilike(verses.translationEn, `%${cleanQ}%`),
                    eq(verses.verseKey, cleanQ)
                  )
            )
            .orderBy(asc(verses.surahId), asc(verses.verseNumber));

          return explicitLimit !== null ? baseQuery.limit(explicitLimit) : baseQuery;
        },
        'GET /api/search'
      );

      res.json({
        query: q,
        normalizedArabicQuery: isArabic ? cleanQ : null,
        totalMatches: matched.length,
        results: matched,
        note: 'Pencarian Arab menormalisasi harakat dan alif washl/hamzah untuk akurasi pencarian teks mushaf.',
      });
    } catch (error) {
      console.error('[API] GET /api/search error:', error);
      res.status(500).json(formatApiError(error, 'Gagal menjalankan pencarian korpus ayat.'));
    }
  });

  app.get('/api/statistics', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [allVerses, allSurahs] = await withDbRetry(
        () =>
          Promise.all([
            db
              .select({
                textClean: verses.textClean,
                wordCount: verses.wordCount,
                letterCount: verses.letterCount,
                juzNumber: verses.juzNumber,
                revelationType: verses.revelationType,
              })
              .from(verses),
            db.select().from(surahs).orderBy(asc(surahs.number)),
          ]),
        'GET /api/statistics'
      );

      const tokenFreq = new Map<string, number>();
      let totalSurfaceTokens = 0;

      for (const v of allVerses) {
        const tokens = v.textClean.split(/\s+/).filter((t) => /[\u0621-\u064A]/.test(t));
        for (const t of tokens) {
          totalSurfaceTokens += 1;
          tokenFreq.set(t, (tokenFreq.get(t) ?? 0) + 1);
        }
      }

      const sortedTokens = Array.from(tokenFreq.entries()).sort((a, b) => b[1] - a[1]);
      const topTokens = sortedTokens.slice(0, 25).map(([word, countVal]) => ({ word, count: countVal }));
      const hapaxExamples = sortedTokens
        .filter(([, c]) => c === 1)
        .slice(0, 18)
        .map(([word]) => word);
      const hapaxCount = sortedTokens.filter(([, c]) => c === 1).length;

      res.json({
        corpusMetrics: {
          uniqueSurfaceTokens: tokenFreq.size,
          totalSurfaceTokens,
          hapaxLegomenaSurfaceCount: hapaxCount,
          averageVersesPerSurah:
            allSurahs.length > 0 ? Number((allVerses.length / allSurahs.length).toFixed(2)) : 0,
          longestSurah: allSurahs.reduce((max, s) => (s.verseCount > max.verseCount ? s : max), allSurahs[0]),
          shortestSurah: allSurahs.reduce((min, s) => (s.verseCount < min.verseCount ? s : min), allSurahs[0]),
        },
        topTokens,
        hapaxExamples,
        polysemousWordsCurated: [
          {
            arabic: 'أُمَّة (Ummah)',
            meanings: [
              'Kelompok/Umat manusia (QS. 2:213)',
              'Imam/Pemimpin teladan — Nabi Ibrahim (QS. 16:120)',
              'Jangka waktu tertentu (QS. 11:8)',
              'Agama/Jalan hidup (QS. 43:22)',
            ],
            source: 'Al-Wujuh wan-Nazha\'ir fil Qur\'an — Muqatil bin Sulaiman & Al-Ashfahani',
          },
          {
            arabic: 'هُدًى (Huda)',
            meanings: [
              'Penjelasan & petunjuk keterangan (QS. 2:2)',
              'Taufik keimanan di dalam hati (QS. 28:56)',
              'Agama Islam itu sendiri (QS. 9:33)',
            ],
            source: 'Al-Mufradat fi Gharib Al-Qur\'an — Ar-Raghib Al-Ashfahani',
          },
          {
            arabic: 'فِتْنَة (Fitnah)',
            meanings: [
              'Ujian/Cobaan keimanan (QS. 29:2)',
              'Syirik dan kekufuran (QS. 2:193)',
              'Persekusi/penindasan terhadap mukmin (QS. 85:10)',
            ],
            source: 'Al-Itqan fi Ulum Al-Qur\'an — As-Suyuthi (Bab Al-Wujuh wan-Nazha\'ir)',
          },
        ],
        datasetDisclosure: {
          dataset: 'Tanzil Simple Clean Normalized Text (6.236 ayat dalam PostgreSQL)',
          method:
            'Frekuensi dihitung atas token permukaan setelah normalisasi harakat dan alif. Analisis frekuensi akar kata penuh (triliteral roots) memerlukan pengaitan penuh korpus morfologi Quranic Arabic Corpus.',
        },
      });
    } catch (error) {
      console.error('GET /api/statistics error:', error);
      res.status(500).json({ error: 'Gagal menghitung statistik korpus Al-Qur\'an.' });
    }
  });

  // 5. History Timeline (BAGIAN 5)
  app.get('/api/history', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const stages = await withDbRetry(
        () =>
          db
            .select()
            .from(revelationChronology)
            .orderBy(asc(revelationChronology.orderIndex)),
        'GET /api/history'
      );
      res.json({ stages });
    } catch (error) {
      console.error('[API] GET /api/history error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat linimasa sejarah wahyu.'));
    }
  });

  // 6. Ulumul Qur'an & Quiz (BAGIAN 7 & 14)
  app.get('/api/ulum', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const chapters = await withDbRetry(
        () => db.select().from(ulumChapters).orderBy(asc(ulumChapters.orderIndex)),
        'GET /api/ulum'
      );
      res.json({ chapters, quiz: ULUM_QUIZ_BANK });
    } catch (error) {
      console.error('[API] GET /api/ulum error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat bab Ulumul Qur\'an.'));
    }
  });

  // 7. Thematic Index (BAGIAN 8)
  app.get('/api/themes', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [themes, mappings] = await withDbRetry(
        () =>
          Promise.all([
            db.select().from(quranThemes).orderBy(asc(quranThemes.id)),
            db
              .select({
                themeId: verseThemes.themeId,
                relevanceJustification: verseThemes.relevanceJustification,
                tafsirSourceRef: verseThemes.tafsirSourceRef,
                verseKey: verses.verseKey,
                textUthmani: verses.textUthmani,
                translationId: verses.translationId,
                surahNameLatin: surahs.nameLatin,
              })
              .from(verseThemes)
              .innerJoin(verses, eq(verseThemes.verseId, verses.id))
              .innerJoin(surahs, eq(verses.surahId, surahs.id)),
          ]),
        'GET /api/themes'
      );

      const themesWithVerses = themes.map((t) => ({
        ...t,
        verses: mappings.filter((m) => m.themeId === t.id),
      }));

      res.json({ themes: themesWithVerses });
    } catch (error) {
      console.error('[API] GET /api/themes error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat indeks tematik.'));
    }
  });

  // 8. Qur'anic Stories Encyclopedia (BAGIAN 9)
  app.get('/api/stories', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const stories = await withDbRetry(
        () => db.select().from(quranStories).orderBy(asc(quranStories.id)),
        'GET /api/stories'
      );
      res.json({ stories });
    } catch (error) {
      console.error('[API] GET /api/stories error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat ensiklopedia kisah Al-Qur\'an.'));
    }
  });

  // 9. Munasabah Network (BAGIAN 10)
  app.get('/api/munasabah', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const { edges, linkedVerses } = await withDbRetry(async () => {
        const edgeRows = await db
          .select()
          .from(verseRelationships)
          .orderBy(asc(verseRelationships.id));
        const keys = Array.from(
          new Set(edgeRows.flatMap((e) => [e.sourceVerseKey, e.targetVerseKey]))
        );
        const verseNodes = await Promise.all(
          keys.map(async (k) => {
            const [row] = await db
              .select({
                verseKey: verses.verseKey,
                textUthmani: verses.textUthmani,
                translationId: verses.translationId,
                revelationType: verses.revelationType,
                surahNameLatin: surahs.nameLatin,
              })
              .from(verses)
              .innerJoin(surahs, eq(verses.surahId, surahs.id))
              .where(eq(verses.verseKey, k))
              .limit(1);
            return row;
          })
        );
        return { edges: edgeRows, linkedVerses: verseNodes };
      }, 'GET /api/munasabah');

      res.json({
        edges,
        nodes: linkedVerses.filter(Boolean),
      });
    } catch (error) {
      console.error('[API] GET /api/munasabah error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat jaringan munasabah.'));
    }
  });

  // 10. References & Mushaf Editions (BAGIAN 12 & 13)
  app.get('/api/references', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [references, editions] = await withDbRetry(
        () =>
          Promise.all([
            db.select().from(quranReferences).orderBy(asc(quranReferences.id)),
            db.select().from(mushafEditions).orderBy(asc(mushafEditions.id)),
          ]),
        'GET /api/references'
      );
      res.json({ references, editions });
    } catch (error) {
      console.error('[API] GET /api/references error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat perpustakaan referensi.'));
    }
  });

  // 11. Authenticated User Workspace (Bookmarks, Notes, Learning Progress)
  app.get('/api/user/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({ user: req.dbUser });
  });

  app.get('/api/user/workspace', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.dbUser!.uid;
      const [userBookmarks, userNotes, userProgress] = await withDbRetry(
        () =>
          Promise.all([
            db.select().from(bookmarks).where(eq(bookmarks.userUid, uid)).orderBy(desc(bookmarks.createdAt)),
            db.select().from(personalNotes).where(eq(personalNotes.userUid, uid)).orderBy(desc(personalNotes.updatedAt)),
            db.select().from(learningProgress).where(eq(learningProgress.userUid, uid)).orderBy(desc(learningProgress.createdAt)),
          ]),
        'GET /api/user/workspace'
      );
      res.json({
        bookmarks: userBookmarks,
        notes: userNotes,
        progress: userProgress,
      });
    } catch (error) {
      console.error('GET /api/user/workspace error:', error);
      res.status(500).json({ error: 'Gagal memuat ruang kerja pribadi.' });
    }
  });

  app.post('/api/user/bookmarks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { verseKey, label } = req.body as { verseKey?: string; label?: string };
      if (!verseKey || !/^\d{1,3}:\d{1,3}$/.test(verseKey)) {
        return res.status(400).json({ error: 'Kunci ayat tidak valid.' });
      }
      const created = await withDbRetry(async () => {
        const existing = await db
          .select()
          .from(bookmarks)
          .where(and(eq(bookmarks.userUid, req.dbUser!.uid), eq(bookmarks.verseKey, verseKey)));

        if (existing.length > 0) {
          return { bookmark: existing[0], createdNew: false };
        }

        const [inserted] = await db
          .insert(bookmarks)
          .values({
            userUid: req.dbUser!.uid,
            verseKey,
            label: label?.trim() || `Ayat ${verseKey}`,
          })
          .returning();
        return { bookmark: inserted, createdNew: true };
      }, 'POST /api/user/bookmarks');

      res.status(created.createdNew ? 201 : 200).json({ bookmark: created.bookmark });
    } catch (error) {
      console.error('POST /api/user/bookmarks error:', error);
      res.status(500).json({ error: 'Gagal menyimpan bookmark.' });
    }
  });

  app.delete('/api/user/bookmarks/:verseKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      await withDbRetry(
        () =>
          db
            .delete(bookmarks)
            .where(
              and(
                eq(bookmarks.userUid, req.dbUser!.uid),
                eq(bookmarks.verseKey, req.params.verseKey)
              )
            ),
        'DELETE /api/user/bookmarks'
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/user/bookmarks error:', error);
      res.status(500).json({ error: 'Gagal menghapus bookmark.' });
    }
  });

  app.post('/api/user/notes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { verseKey, noteType = 'tadabbur', content } = req.body as {
        verseKey?: string;
        noteType?: string;
        content?: string;
      };
      if (!verseKey || !content?.trim()) {
        return res.status(400).json({ error: 'Kunci ayat dan isi catatan wajib diisi.' });
      }
      const [created] = await withDbRetry(
        () =>
          db
            .insert(personalNotes)
            .values({
              userUid: req.dbUser!.uid,
              verseKey,
              noteType,
              content: content.trim(),
            })
            .returning(),
        'POST /api/user/notes'
      );
      res.status(201).json({ note: created });
    } catch (error) {
      console.error('POST /api/user/notes error:', error);
      res.status(500).json({ error: 'Gagal menyimpan catatan pribadi.' });
    }
  });

  app.delete('/api/user/notes/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (Number.isNaN(id)) return res.status(400).json({ error: 'ID catatan tidak valid.' });
      await withDbRetry(
        () =>
          db
            .delete(personalNotes)
            .where(and(eq(personalNotes.id, id), eq(personalNotes.userUid, req.dbUser!.uid))),
        'DELETE /api/user/notes'
      );
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/user/notes error:', error);
      res.status(500).json({ error: 'Gagal menghapus catatan.' });
    }
  });

  app.post('/api/user/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { moduleType, itemKey, score } = req.body as {
        moduleType?: string;
        itemKey?: string;
        score?: number;
      };
      if (!moduleType || !itemKey) {
        return res.status(400).json({ error: 'Data progres belajar tidak lengkap.' });
      }
      const [created] = await withDbRetry(
        () =>
          db
            .insert(learningProgress)
            .values({
              userUid: req.dbUser!.uid,
              moduleType,
              itemKey,
              score: typeof score === 'number' ? score : null,
              completed: true,
            })
            .returning(),
        'POST /api/user/progress'
      );
      res.status(201).json({ progress: created });
    } catch (error) {
      console.error('POST /api/user/progress error:', error);
      res.status(500).json({ error: 'Gagal mencatat riwayat belajar.' });
    }
  });

  // 12. Admin & Editorial Control Panel (BAGIAN 17)
  app.get('/api/admin/overview', async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [submissions, auditLogs, allUsers] = await withDbRetry(
        () =>
          Promise.all([
            db.select().from(editorialSubmissions).orderBy(desc(editorialSubmissions.updatedAt)).limit(50),
            db.select().from(verificationRecords).orderBy(desc(verificationRecords.createdAt)).limit(50),
            db
              .select({
                id: users.id,
                uid: users.uid,
                email: users.email,
                displayName: users.displayName,
                role: users.role,
                createdAt: users.createdAt,
              })
              .from(users)
              .orderBy(asc(users.id)),
          ]),
        'GET /api/admin/overview'
      );
      res.json({
        submissions,
        auditLogs,
        users: allUsers,
      });
    } catch (error) {
      console.error('[API] GET /api/admin/overview error:', error);
      res.status(500).json(formatApiError(error, 'Gagal memuat panel kontrol editorial.'));
    }
  });

  app.post('/api/admin/submissions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { entityType, entityKey, title, proposedText, sourceCitation } = req.body as {
        entityType?: string;
        entityKey?: string;
        title?: string;
        proposedText?: string;
        sourceCitation?: string;
      };
      if (!entityType || !entityKey || !title?.trim() || !proposedText?.trim() || !sourceCitation?.trim()) {
        return res.status(400).json({
          error: 'Semua kolom wajib diisi termasuk rujukan kitab sumber (tidak boleh tanpa sitasi).',
        });
      }

      // BAGIAN 16/17: Every new submission MUST start as DRAFT, never automatically Verified
      const [submission] = await db
        .insert(editorialSubmissions)
        .values({
          entityType,
          entityKey: entityKey.trim(),
          title: title.trim(),
          proposedContent: { text: proposedText.trim() },
          sourceCitation: sourceCitation.trim(),
          workflowStatus: 'DRAFT',
          submittedByUid: req.dbUser!.uid,
          submittedByEmail: req.dbUser!.email,
        })
        .returning();

      await db.insert(verificationRecords).values({
        entityType,
        entityKey: entityKey.trim(),
        previousStatus: null,
        newStatus: 'DRAFT',
        reviewerUid: req.dbUser!.uid,
        reviewerEmail: req.dbUser!.email,
        reviewerRole: req.dbUser!.role,
        changeSummary: `Pengajuan draf baru: ${title.trim()}`,
        sourceVerified: sourceCitation.trim(),
      });

      res.status(201).json({ submission });
    } catch (error) {
      console.error('POST /api/admin/submissions error:', error);
      res.status(500).json({ error: 'Gagal mengirim pengajuan editorial.' });
    }
  });

  app.patch(
    '/api/admin/submissions/:id/transition',
    requireAuth,
    requireEditorialRole([
      'super_admin',
      'editor_quran',
      'editor_tafsir',
      'reviewer_arabic',
      'reviewer_hadith',
    ]),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const { nextStatus, reviewNote } = req.body as { nextStatus?: string; reviewNote?: string };
        const allowedTransitions: Record<string, string[]> = {
          DRAFT: ['REVIEW'],
          REVIEW: ['VERIFIED', 'DRAFT'],
          VERIFIED: ['PUBLISHED', 'REVIEW'],
          PUBLISHED: ['REVIEW'],
        };

        const existingRows = await db
          .select()
          .from(editorialSubmissions)
          .where(eq(editorialSubmissions.id, id))
          .limit(1);

        if (existingRows.length === 0) {
          return res.status(404).json({ error: 'Pengajuan tidak ditemukan.' });
        }

        const current = existingRows[0];
        if (!nextStatus || !allowedTransitions[current.workflowStatus]?.includes(nextStatus)) {
          return res.status(400).json({
            error: `Transisi status dari ${current.workflowStatus} ke ${nextStatus} tidak diizinkan (Alur wajib: DRAFT → REVIEW → VERIFIED → PUBLISHED).`,
          });
        }

        const [updated] = await db
          .update(editorialSubmissions)
          .set({
            workflowStatus: nextStatus,
            reviewedByUid: req.dbUser!.uid,
            reviewNote: reviewNote?.trim() || current.reviewNote,
            updatedAt: new Date(),
          })
          .where(eq(editorialSubmissions.id, id))
          .returning();

        await db.insert(verificationRecords).values({
          entityType: current.entityType,
          entityKey: current.entityKey,
          previousStatus: current.workflowStatus,
          newStatus: nextStatus,
          reviewerUid: req.dbUser!.uid,
          reviewerEmail: req.dbUser!.email,
          reviewerRole: req.dbUser!.role,
          changeSummary: reviewNote?.trim() || `Status diubah menjadi ${nextStatus}`,
          sourceVerified: current.sourceCitation,
        });

        res.json({ submission: updated });
      } catch (error) {
        console.error('PATCH /api/admin/submissions/:id/transition error:', error);
        res.status(500).json({ error: 'Gagal memperbarui status verifikasi.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:uid/role',
    requireAuth,
    requireEditorialRole(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const { role } = req.body as { role?: string };
        const validRoles = [
          'super_admin',
          'editor_quran',
          'editor_tafsir',
          'reviewer_arabic',
          'reviewer_hadith',
          'researcher',
          'user',
        ];
        if (!role || !validRoles.includes(role)) {
          return res.status(400).json({ error: 'Role tidak valid.' });
        }

        const [updated] = await db
          .update(users)
          .set({ role, updatedAt: new Date() })
          .where(eq(users.uid, req.params.uid))
          .returning();

        if (!updated) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        res.json({ user: updated });
      } catch (error) {
        console.error('PATCH /api/admin/users/:uid/role error:', error);
        res.status(500).json({ error: 'Gagal mengubah hak akses pengguna.' });
      }
    }
  );

  // Vite integration / static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Qur'an Intelligence server running on http://0.0.0.0:${PORT}`);
    checkDatabaseHealth()
      .then((health) => {
        if (health.connected) {
          console.log(
            `[DB] PostgreSQL connected (${health.latencyMs}ms): ${health.surahCount} surah, ${health.verseCount} ayat, ${health.juzCount} juz.`
          );
        } else {
          console.warn(
            `[DB] Initial PostgreSQL health check warning (${health.errorCode}): ${health.errorMessage}`
          );
        }
      })
      .catch((err) => {
        console.warn('[DB] Health check skipped:', err?.message || err);
      });
  });
}

startServer();
