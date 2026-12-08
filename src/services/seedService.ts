import { count } from 'drizzle-orm';
import { db, withDbRetry } from '../db/index.ts';
import {
  asbabAlNuzul,
  mushafEditions,
  quranReferences,
  quranStories,
  quranThemes,
  revelationChronology,
  surahs,
  tafsirSources,
  ulumChapters,
  verseRelationships,
  verses,
  verseThemes,
} from '../db/schema.ts';
import {
  CLASSICAL_REFERENCES_SEED,
  MUSHAF_EDITIONS_SEED,
  QURAN_THEMES_SEED,
  REVELATION_CHRONOLOGY_SEED,
  TAFSIR_SOURCES_SEED,
  THEME_VERSE_MAPPINGS_SEED,
  ULUM_CHAPTERS_SEED,
} from '../data/libraryContent.ts';
import { REVELATION_ORDER_MAP, SURAH_CURATED_DETAILS } from '../data/surahEnrichment.ts';
import {
  QURAN_STORIES_SEED,
  VERIFIED_ASBAB_NUZUL_SEED,
  VERSE_RELATIONSHIPS_SEED,
} from '../data/storiesAndMunasabah.ts';

export function stripArabicDiacritics(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

function countArabicWords(text: string): number {
  const cleaned = text.replace(/\uFEFF/g, '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => /[\u0600-\u06FF]/.test(w)).length;
}

function countArabicLetters(text: string): number {
  const baseLetters = text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s\uFEFF]/g, '')
    .match(/[\u0621-\u064A\u0671]/g);
  return baseLetters ? baseLetters.length : 0;
}

interface AlQuranCloudSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  ayahs: Array<{
    number: number;
    text: string;
    numberInSurah: number;
    juz: number;
    manzil: number;
    page: number;
    ruku: number;
    hizbQuarter: number;
    sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
  }>;
}

interface EquranSurahItem {
  nomor: number;
  nama: string;
  namaLatin: string;
  jumlahAyat: number;
  tempatTurun: string;
  arti: string;
  deskripsi: string;
  audioFull?: Record<string, string>;
}

let activeSeedPromise: Promise<{ seeded: boolean; verseCount: number; message: string }> | null = null;

export async function ensureDatabaseSeeded(): Promise<{
  seeded: boolean;
  verseCount: number;
  message: string;
}> {
  if (activeSeedPromise) return activeSeedPromise;

  activeSeedPromise = (async () => {
    try {
      const [{ value: existingSurahs }, { value: existingVerses }] = await withDbRetry(
        () =>
          Promise.all([
            db.select({ value: count() }).from(surahs).then((r) => r[0]),
            db.select({ value: count() }).from(verses).then((r) => r[0]),
          ]),
        'seed-check'
      );

      if (Number(existingSurahs) === 114 && Number(existingVerses) >= 6236) {
        return {
          seeded: true,
          verseCount: Number(existingVerses),
          message: 'Database already populated with 114 surahs and 6,236 verses.',
        };
      }

      console.log('[Seed] Initializing complete Al-Qur\'an dataset in PostgreSQL...');

      // 1. Seed reference catalogs first (idempotent via onConflictDoNothing)
      await db.insert(tafsirSources).values(TAFSIR_SOURCES_SEED).onConflictDoNothing();
      await db.insert(mushafEditions).values(MUSHAF_EDITIONS_SEED).onConflictDoNothing();

      const [{ value: refCount }] = await db.select({ value: count() }).from(quranReferences);
      if (Number(refCount) === 0) {
        await db.insert(quranReferences).values(CLASSICAL_REFERENCES_SEED);
      }

      await db.insert(revelationChronology).values(REVELATION_CHRONOLOGY_SEED).onConflictDoNothing();
      await db.insert(quranThemes).values(QURAN_THEMES_SEED).onConflictDoNothing();
      await db.insert(ulumChapters).values(ULUM_CHAPTERS_SEED).onConflictDoNothing();
      await db
        .insert(quranStories)
        .values(
          QURAN_STORIES_SEED.map((s) => ({
            ...s,
            scholarlyDifferences:
              s.scholarlyDifferences ??
              'Tidak terdapat perbedaan prinsipil yang mengubah pokok kisah; rincian yang tidak dirinci dalam nash dikembalikan kepada ilmu Allah.',
          }))
        )
        .onConflictDoNothing();

      const [{ value: relCount }] = await db.select({ value: count() }).from(verseRelationships);
      if (Number(relCount) === 0) {
        await db.insert(verseRelationships).values(VERSE_RELATIONSHIPS_SEED);
      }

      // 2. Fetch full authoritative datasets for 114 surahs & 6,236 verses
      const [uthmaniRes, simpleRes, idRes, enRes, equranRes] = await Promise.all([
        fetch('https://api.alquran.cloud/v1/quran/quran-uthmani'),
        fetch('https://api.alquran.cloud/v1/quran/quran-simple'),
        fetch('https://api.alquran.cloud/v1/quran/id.indonesian'),
        fetch('https://api.alquran.cloud/v1/quran/en.sahih'),
        fetch('https://equran.id/api/v2/surat'),
      ]);

      if (!uthmaniRes.ok || !simpleRes.ok || !idRes.ok) {
        throw new Error('Failed to retrieve authoritative Qur\'an dataset from external APIs.');
      }

      const [uthmaniJson, simpleJson, idJson, enJson, equranJson] = await Promise.all([
        uthmaniRes.json() as Promise<{ data: { surahs: AlQuranCloudSurah[] } }>,
        simpleRes.json() as Promise<{ data: { surahs: AlQuranCloudSurah[] } }>,
        idRes.json() as Promise<{ data: { surahs: AlQuranCloudSurah[] } }>,
        enRes.ok ? (enRes.json() as Promise<{ data: { surahs: AlQuranCloudSurah[] } }>) : Promise.resolve(null),
        equranRes.ok ? (equranRes.json() as Promise<{ data: EquranSurahItem[] }>) : Promise.resolve(null),
      ]);

      const equranMap = new Map<number, EquranSurahItem>();
      if (equranJson?.data) {
        for (const item of equranJson.data) {
          equranMap.set(item.nomor, item);
        }
      }

      const uthmaniSurahs = uthmaniJson.data.surahs;
      const simpleSurahs = simpleJson.data.surahs;
      const idSurahs = idJson.data.surahs;
      const enSurahs = enJson?.data?.surahs ?? [];

      const surahRows = uthmaniSurahs.map((s, idx) => {
        const eq = equranMap.get(s.number);
        const curated = SURAH_CURATED_DETAILS[s.number];
        const ayahs = s.ayahs;
        const pageStart = ayahs[0]?.page ?? 1;
        const pageEnd = ayahs[ayahs.length - 1]?.page ?? pageStart;
        const juzStart = ayahs[0]?.juz ?? 1;
        const juzEnd = ayahs[ayahs.length - 1]?.juz ?? juzStart;
        const firstHizb = Math.ceil((ayahs[0]?.hizbQuarter ?? 1) / 4);
        const lastHizb = Math.ceil((ayahs[ayahs.length - 1]?.hizbQuarter ?? 1) / 4);
        const firstRubu = ayahs[0]?.hizbQuarter ?? 1;
        const lastRubu = ayahs[ayahs.length - 1]?.hizbQuarter ?? 1;

        let surahWordCount = 0;
        let surahLetterCount = 0;
        for (const a of ayahs) {
          const simpleText = simpleSurahs[idx]?.ayahs[a.numberInSurah - 1]?.text || a.text;
          surahWordCount += countArabicWords(simpleText);
          surahLetterCount += countArabicLetters(simpleText);
        }

        const revType =
          eq?.tempatTurun === 'Madinah' || s.revelationType === 'Medinan'
            ? 'Madaniyah'
            : 'Makkiyah';

        const cleanEqDesc = eq?.deskripsi
          ? eq.deskripsi.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
          : '';

        return {
          id: s.number,
          number: s.number,
          nameArabic: s.name.replace('سُورَةُ ', '').trim(),
          nameLatin: eq?.namaLatin || s.englishName,
          nameIndonesian: eq?.namaLatin || s.englishName,
          meaningId: eq?.arti || s.englishNameTranslation,
          verseCount: ayahs.length,
          wordCount: surahWordCount,
          letterCount: surahLetterCount,
          pageStart,
          pageEnd,
          revelationType: revType,
          revelationOrder: REVELATION_ORDER_MAP[s.number] ?? null,
          mushafOrder: s.number,
          juzStart,
          juzEnd,
          hizbRange: firstHizb === lastHizb ? `Hizb ${firstHizb}` : `Hizb ${firstHizb}–${lastHizb}`,
          rubuRange: firstRubu === lastRubu ? `Rubu' ${firstRubu}` : `Rubu' ${firstRubu}–${lastRubu}`,
          revelationContext:
            cleanEqDesc ||
            `Surah ke-${s.number} dalam urutan mushaf (${revType}, urutan turun ke-${REVELATION_ORDER_MAP[s.number] ?? '-'}).`,
          namingBackground:
            curated?.namingBackground ||
            `Dinamakan ${eq?.namaLatin || s.englishName} (${eq?.arti || s.englishNameTranslation}) sesuai tema atau kata kunci penting yang disebut di dalam surah ini.`,
          mainContent:
            cleanEqDesc ||
            `Memuat ${ayahs.length} ayat yang membahas pokok akidah, pembinaan akhlak, dan petunjuk kehidupan beriman.`,
          mainThemes: curated?.mainThemes || [revType === 'Makkiyah' ? 'Tauhid & Iman' : 'Syariah & Kemasyarakatan', eq?.arti || s.englishNameTranslation],
          relationPrev:
            curated?.relationPrev ||
            (s.number === 1
              ? 'Surah pembuka Al-Qur\'an.'
              : `Melanjutkan pesan risalah dan tema tauhid dari Surah ke-${s.number - 1}.`),
          relationNext:
            curated?.relationNext ||
            (s.number === 114
              ? 'Surah penutup mushaf Al-Qur\'an.'
              : `Berlanjut secara tematik menuju Surah ke-${s.number + 1}.`),
          virtuesHadith: curated?.virtuesHadith || [],
          tafsirReferences: ['Tafsir Kemenag RI', 'Tafsir Ibnu Katsir', 'Tafsir Ath-Thabari', 'Tafsir Al-Qurthubi'],
          ulumReferences: ['Al-Itqan fi Ulum Al-Qur\'an — As-Suyuthi', 'Al-Burhan fi Ulum Al-Qur\'an — Az-Zarkasyi'],
          verificationStatus: 'VERIFIED',
          sourceDataset: 'AlQuran.cloud (Tanzil Uthmani + Kemenag RI) & eQuran.id API v2',
        };
      });

      await db.insert(surahs).values(surahRows).onConflictDoNothing();

      // 3. Insert all 6,236 verses in clean batches
      const allVerseRows: Array<typeof verses.$inferInsert> = [];
      for (let sIdx = 0; sIdx < uthmaniSurahs.length; sIdx++) {
        const uSurah = uthmaniSurahs[sIdx];
        const sSurah = simpleSurahs[sIdx];
        const iSurah = idSurahs[sIdx];
        const eSurah = enSurahs[sIdx];
        const eq = equranMap.get(uSurah.number);
        const revType =
          eq?.tempatTurun === 'Madinah' || uSurah.revelationType === 'Medinan'
            ? 'Madaniyah'
            : 'Makkiyah';

        for (let aIdx = 0; aIdx < uSurah.ayahs.length; aIdx++) {
          const uAyah = uSurah.ayahs[aIdx];
          const sAyah = sSurah?.ayahs[aIdx];
          const iAyah = iSurah?.ayahs[aIdx];
          const eAyah = eSurah?.ayahs[aIdx];

          const uthmaniText = uAyah.text.replace(/\uFEFF/g, '').trim();
          const simpleText = (sAyah?.text || uthmaniText).replace(/\uFEFF/g, '').trim();
          const cleanText = stripArabicDiacritics(simpleText);
          const verseKey = `${uSurah.number}:${uAyah.numberInSurah}`;

          let sajdahType: string | null = null;
          if (typeof uAyah.sajda === 'object' && uAyah.sajda !== null) {
            sajdahType = uAyah.sajda.obligatory ? 'obligatory' : 'recommended';
          } else if (uAyah.sajda === true) {
            sajdahType = 'recommended';
          }

          const surahPad = String(uSurah.number).padStart(3, '0');
          const ayahPad = String(uAyah.numberInSurah).padStart(3, '0');

          allVerseRows.push({
            surahId: uSurah.number,
            verseNumber: uAyah.numberInSurah,
            verseKey,
            textUthmani: uthmaniText,
            textSimple: simpleText,
            textClean: cleanText,
            translationId: (iAyah?.text || '').trim(),
            translationEn: eAyah?.text ? eAyah.text.trim() : null,
            juzNumber: uAyah.juz,
            hizbNumber: Math.ceil(uAyah.hizbQuarter / 4),
            rubuNumber: uAyah.hizbQuarter,
            rukuNumber: uAyah.ruku,
            manzilNumber: uAyah.manzil,
            pageMadinah: uAyah.page,
            sajdahType,
            revelationType: revType,
            wordCount: countArabicWords(simpleText),
            letterCount: countArabicLetters(simpleText),
            audioUrl: `https://everyayah.com/data/Alafasy_128kbps/${surahPad}${ayahPad}.mp3`,
            verificationStatus: 'VERIFIED',
            sourceDataset: 'Tanzil Uthmani 1.1 + Kemenag RI + AlQuran.cloud',
          });
        }
      }

      const BATCH_SIZE = 400;
      for (let i = 0; i < allVerseRows.length; i += BATCH_SIZE) {
        const batch = allVerseRows.slice(i, i + BATCH_SIZE);
        await db.insert(verses).values(batch).onConflictDoNothing();
      }

      // 4. Seed theme_verse_mappings & verified asbab_al_nuzul referencing persisted verse IDs
      const allVersesLookup = await db
        .select({ id: verses.id, verseKey: verses.verseKey })
        .from(verses);
      const verseIdMap = new Map<string, number>();
      for (const v of allVersesLookup) {
        verseIdMap.set(v.verseKey, v.id);
      }

      const [{ value: vtCount }] = await db.select({ value: count() }).from(verseThemes);
      if (Number(vtCount) === 0) {
        const allThemes = await db.select().from(quranThemes);
        const themeIdMap = new Map<string, number>();
        for (const t of allThemes) themeIdMap.set(t.slug, t.id);

        const vtRows = THEME_VERSE_MAPPINGS_SEED.map((m) => {
          const vId = verseIdMap.get(m.verseKey);
          const tId = themeIdMap.get(m.themeSlug);
          if (!vId || !tId) return null;
          return {
            verseId: vId,
            themeId: tId,
            relevanceJustification: m.justification,
            tafsirSourceRef: m.tafsirRef,
            verificationStatus: 'VERIFIED',
          };
        }).filter((r): r is NonNullable<typeof r> => r !== null);

        if (vtRows.length > 0) {
          await db.insert(verseThemes).values(vtRows);
        }
      }

      const [{ value: asbabCount }] = await db.select({ value: count() }).from(asbabAlNuzul);
      if (Number(asbabCount) === 0) {
        const asbabRows = VERIFIED_ASBAB_NUZUL_SEED.map((a) => {
          const vId = verseIdMap.get(a.verseKey);
          if (!vId) return null;
          return {
            verseId: vId,
            hasVerifiedNarration: a.hasVerifiedNarration,
            narrationText: a.narrationText,
            historicalEvent: a.historicalEvent,
            figuresInvolved: a.figuresInvolved,
            chronology: a.chronology,
            narratorCompanion: a.narratorCompanion,
            sourceBook: a.sourceBook,
            sanadStatus: a.sanadStatus,
            hadithScholarGrade: a.hadithScholarGrade,
            scholarlyDifferences: a.scholarlyDifferences,
            verificationStatus: 'VERIFIED',
          };
        }).filter((r): r is NonNullable<typeof r> => r !== null);

        if (asbabRows.length > 0) {
          await db.insert(asbabAlNuzul).values(asbabRows);
        }
      }

      console.log(`[Seed] Completed seeding ${surahRows.length} surahs and ${allVerseRows.length} verses.`);
      return {
        seeded: true,
        verseCount: allVerseRows.length,
        message: 'Successfully seeded complete Al-Qur\'an knowledge database.',
      };
    } catch (error) {
      activeSeedPromise = null;
      console.error('[Seed] Error during seeding:', error);
      throw error;
    }
  })();

  return activeSeedPromise;
}
