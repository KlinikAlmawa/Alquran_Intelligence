export type WorkspaceTab =
  | 'dashboard'
  | 'surahs'
  | 'surah-detail'
  | 'verse'
  | 'history'
  | 'makkiyah'
  | 'ulum'
  | 'themes'
  | 'stories'
  | 'munasabah'
  | 'statistics'
  | 'mushaf'
  | 'references'
  | 'workspace'
  | 'admin';

export type StudyMode = 'learn' | 'scholar';

export interface SurahSummary {
  id: number;
  number: number;
  nameArabic: string;
  nameLatin: string;
  nameIndonesian?: string;
  meaningId: string;
  verseCount: number;
  wordCount: number;
  letterCount: number;
  revelationType: 'Makkiyah' | 'Madaniyah' | string;
  revelationOrder: number | null;
  mushafOrder?: number;
  juzStart: number;
  juzEnd: number;
  hizbRange?: string | null;
  rubuRange?: string | null;
  pageStart: number;
  pageEnd: number;
  revelationContext?: string | null;
  namingBackground?: string | null;
  mainContent?: string | null;
  mainThemes?: string[] | null;
  relationPrev?: string | null;
  relationNext?: string | null;
  virtuesHadith?: Array<{
    text: string;
    narrator: string;
    source: string;
    grade: string;
  }> | null;
  tafsirReferences?: string[] | null;
  ulumReferences?: string[] | null;
  verificationStatus?: string;
  sourceDataset?: string;
}

export interface VerseRecord {
  id: number;
  surahId: number;
  verseNumber: number;
  verseKey: string;
  textUthmani: string;
  textSimple: string;
  textClean: string;
  translationId: string;
  translationEn: string | null;
  juzNumber: number;
  hizbNumber: number;
  rubuNumber: number;
  rukuNumber: number;
  manzilNumber: number;
  pageMadinah: number;
  sajdahType: string | null;
  revelationType: string;
  wordCount: number;
  letterCount: number;
  audioUrl: string | null;
  verificationStatus: string;
  sourceDataset: string;
}

export interface VerseWordRecord {
  id: number;
  position: number;
  textUthmani: string;
  textImlaei: string;
  textClean: string;
  transliteration: string | null;
  translationId: string | null;
  translationEn: string | null;
  rootArabic: string | null;
  lemma: string | null;
  posTag: string | null;
  wazan: string | null;
  grammaticalNumber: string | null;
  grammaticalGender: string | null;
  irabCase: string | null;
  nahwuRole: string | null;
  contextualMeaning: string | null;
  dictionaryRef: string | null;
  lineNumber: number | null;
  audioUrl: string | null;
  verificationStatus: string;
}

export interface TafsirEntryRecord {
  id: number;
  coreExplanation: string;
  arabicExcerpt: string | null;
  contextNote: string | null;
  scholarOpinion: string | null;
  evidenceDalil: string | null;
  similaritiesNotes: string | null;
  differencesNotes: string | null;
  volumePageRef: string;
  language: string;
  verificationStatus: string;
  source: {
    id: number;
    slug: string;
    title: string;
    arabicTitle: string | null;
    author: string;
    era: string | null;
    methodology: string;
    edition: string | null;
    sourceUrl: string | null;
  };
}

export interface OverviewData {
  stats: {
    totalSurahs: number;
    totalVerses: number;
    totalJuz: number;
    totalHizb: number;
    totalRubu: number;
    totalPagesMadinah: number;
    totalWords: number;
    totalLetters: number;
    makkiyahSurahCount: number;
    madaniyahSurahCount: number;
    makkiyahVerseCount: number;
    madaniyahVerseCount: number;
  };
  methodology: Record<string, string>;
  juzDistribution: Array<{ juzNumber: number; verseCount: number; wordCount: number }>;
  surahsSummary: SurahSummary[];
  mushafEditions: MushafEditionRecord[];
}

export interface MushafEditionRecord {
  id: number;
  slug: string;
  name: string;
  riwayat: string;
  rasm: string;
  totalPages: number;
  linesPerPage: string;
  totalVersesCount: number;
  countingSystem: string;
  publisher: string;
  layoutNotes: string;
}

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
}
