import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users & RBAC (BAGIAN 17: Super Admin, Editor Al-Qur'an, Editor Tafsir, Reviewer Bahasa Arab, Reviewer Hadis, Peneliti, Pengguna umum)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('researcher'), // super_admin | editor_quran | editor_tafsir | reviewer_arabic | reviewer_hadith | researcher | user
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Surahs (114 Surahs)
export const surahs = pgTable('surahs', {
  id: integer('id').primaryKey(), // 1..114
  number: integer('number').notNull().unique(),
  nameArabic: text('name_arabic').notNull(),
  nameLatin: text('name_latin').notNull(),
  nameIndonesian: text('name_indonesian').notNull(),
  meaningId: text('meaning_id').notNull(),
  verseCount: integer('verse_count').notNull(),
  wordCount: integer('word_count').notNull().default(0),
  letterCount: integer('letter_count').notNull().default(0),
  pageStart: integer('page_start').notNull().default(1),
  pageEnd: integer('page_end').notNull().default(1),
  revelationType: text('revelation_type').notNull(), // Makkiyah | Madaniyah
  revelationOrder: integer('revelation_order'),
  mushafOrder: integer('mushaf_order').notNull(),
  juzStart: integer('juz_start').notNull().default(1),
  juzEnd: integer('juz_end').notNull().default(1),
  hizbRange: text('hizb_range'),
  rubuRange: text('rubu_range'),
  revelationContext: text('revelation_context'),
  namingBackground: text('naming_background'),
  mainContent: text('main_content'),
  mainThemes: jsonb('main_themes').$type<string[]>().default([]),
  relationPrev: text('relation_prev'),
  relationNext: text('relation_next'),
  virtuesHadith: jsonb('virtues_hadith').$type<Array<{
    text: string;
    narrator: string;
    source: string;
    grade: string;
  }>>().default([]),
  tafsirReferences: jsonb('tafsir_references').$type<string[]>().default([]),
  ulumReferences: jsonb('ulum_references').$type<string[]>().default([]),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  sourceDataset: text('source_dataset').notNull().default('Tanzil Uthmani 1.1 + Kemenag RI + AlQuran.cloud'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Verses (6,236 Verses)
export const verses = pgTable(
  'verses',
  {
    id: serial('id').primaryKey(),
    surahId: integer('surah_id')
      .references(() => surahs.id, { onDelete: 'cascade' })
      .notNull(),
    verseNumber: integer('verse_number').notNull(),
    verseKey: text('verse_key').notNull().unique(), // e.g. "2:255"
    textUthmani: text('text_uthmani').notNull(),
    textSimple: text('text_simple').notNull(),
    textClean: text('text_clean').notNull(), // stripped of diacritics for Arabic search
    translationId: text('translation_id').notNull(), // Kemenag RI
    translationEn: text('translation_en'), // Sahih International
    juzNumber: integer('juz_number').notNull(),
    hizbNumber: integer('hizb_number').notNull(),
    rubuNumber: integer('rubu_number').notNull(),
    rukuNumber: integer('ruku_number').notNull().default(1),
    manzilNumber: integer('manzil_number').notNull().default(1),
    pageMadinah: integer('page_madinah').notNull().default(1),
    sajdahType: text('sajdah_type'), // null | recommended | obligatory
    revelationType: text('revelation_type').notNull(),
    wordCount: integer('word_count').notNull().default(0),
    letterCount: integer('letter_count').notNull().default(0),
    audioUrl: text('audio_url'),
    munasabahPrev: text('munasabah_prev'),
    munasabahNext: text('munasabah_next'),
    contextNote: text('context_note'),
    verificationStatus: text('verification_status').notNull().default('VERIFIED'),
    sourceDataset: text('source_dataset').notNull().default('Tanzil Uthmani + Kemenag RI'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('verses_surah_num_idx').on(table.surahId, table.verseNumber)]
);

// 4. Word Roots & Lexicon
export const wordRoots = pgTable('word_roots', {
  id: serial('id').primaryKey(),
  rootArabic: text('root_arabic').notNull().unique(),
  transliteration: text('transliteration'),
  coreMeaningId: text('core_meaning_id').notNull(),
  occurrenceCount: integer('occurrence_count').notNull().default(0),
  dictionaryRef: text('dictionary_ref').default("Mufradat Alfazh Al-Qur'an — Ar-Raghib Al-Ashfahani"),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 5. Verse Words (Word-by-Word Morphology)
export const verseWords = pgTable('verse_words', {
  id: serial('id').primaryKey(),
  verseId: integer('verse_id')
    .references(() => verses.id, { onDelete: 'cascade' })
    .notNull(),
  position: integer('position').notNull(),
  textUthmani: text('text_uthmani').notNull(),
  textImlaei: text('text_imlaei').notNull(),
  textClean: text('text_clean').notNull(),
  transliteration: text('transliteration'),
  translationId: text('translation_id'),
  translationEn: text('translation_en'),
  rootArabic: text('root_arabic'),
  lemma: text('lemma'),
  posTag: text('pos_tag'), // Isim | Fi'il | Harf
  wazan: text('wazan'),
  grammaticalNumber: text('grammatical_number'), // Mufrad | Mutsanna | Jamak
  grammaticalGender: text('grammatical_gender'), // Mudzakkar | Muannats
  irabCase: text('irab_case'), // Marfu' | Manshub | Majrur | Majzum | Mabni
  nahwuRole: text('nahwu_role'),
  contextualMeaning: text('contextual_meaning'),
  dictionaryRef: text('dictionary_ref'),
  lineNumber: integer('line_number'),
  audioUrl: text('audio_url'),
  verificationStatus: text('verification_status').notNull().default('DRAFT'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. Tafsir Sources
export const tafsirSources = pgTable('tafsir_sources', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  arabicTitle: text('arabic_title'),
  author: text('author').notNull(),
  era: text('era'),
  language: text('language').notNull(),
  methodology: text('methodology').notNull(), // Bil-Ma'tsur | Bir-Ra'yi | Ahkam | Adabi | Tahlili
  publisher: text('publisher'),
  edition: text('edition'),
  externalApiId: text('external_api_id'),
  sourceUrl: text('source_url'),
  licenseStatus: text('license_status').notNull(),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Tafsir Entries
export const tafsirEntries = pgTable('tafsir_entries', {
  id: serial('id').primaryKey(),
  verseId: integer('verse_id')
    .references(() => verses.id, { onDelete: 'cascade' })
    .notNull(),
  sourceId: integer('source_id')
    .references(() => tafsirSources.id, { onDelete: 'cascade' })
    .notNull(),
  coreExplanation: text('core_explanation').notNull(),
  arabicExcerpt: text('arabic_excerpt'),
  contextNote: text('context_note'),
  scholarOpinion: text('scholar_opinion'),
  evidenceDalil: text('evidence_dalil'),
  similaritiesNotes: text('similarities_notes'),
  differencesNotes: text('differences_notes'),
  volumePageRef: text('volume_page_ref').notNull(),
  language: text('language').notNull().default('id'),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 8. Asbabun Nuzul
export const asbabAlNuzul = pgTable('asbab_al_nuzul', {
  id: serial('id').primaryKey(),
  verseId: integer('verse_id')
    .references(() => verses.id, { onDelete: 'cascade' })
    .notNull(),
  hasVerifiedNarration: boolean('has_verified_narration').notNull().default(false),
  narrationText: text('narration_text').notNull(),
  historicalEvent: text('historical_event'),
  figuresInvolved: text('figures_involved'),
  chronology: text('chronology'),
  narratorCompanion: text('narrator_companion'),
  sourceBook: text('source_book').notNull(),
  sanadStatus: text('sanad_status').notNull(),
  hadithScholarGrade: text('hadith_scholar_grade'),
  scholarlyDifferences: text('scholarly_differences'),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Thematic Index
export const quranThemes = pgTable('quran_themes', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameId: text('name_id').notNull(),
  nameAr: text('name_ar'),
  categoryGroup: text('category_group').notNull(),
  description: text('description').notNull(),
  scholarlyBasis: text('scholarly_basis').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const verseThemes = pgTable('verse_themes', {
  id: serial('id').primaryKey(),
  verseId: integer('verse_id')
    .references(() => verses.id, { onDelete: 'cascade' })
    .notNull(),
  themeId: integer('theme_id')
    .references(() => quranThemes.id, { onDelete: 'cascade' })
    .notNull(),
  relevanceJustification: text('relevance_justification').notNull(),
  tafsirSourceRef: text('tafsir_source_ref').notNull(),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Revelation Chronology Timeline (BAGIAN 5)
export const revelationChronology = pgTable('revelation_chronology', {
  id: serial('id').primaryKey(),
  orderIndex: integer('order_index').notNull().unique(),
  periodPhase: text('period_phase').notNull(), // Pra-Kenabian | Periode Makkah | Periode Madinah | Kodifikasi Mushaf
  yearLabel: text('year_label').notNull(),
  title: text('title').notNull(),
  arabicTitle: text('arabic_title'),
  summary: text('summary').notNull(),
  historicalDetails: text('historical_details').notNull(),
  keyVerses: jsonb('key_verses').$type<string[]>().default([]),
  keyFigures: jsonb('key_figures').$type<string[]>().default([]),
  location: text('location'),
  primarySources: jsonb('primary_sources').$type<string[]>().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. Ulumul Qur'an Library (BAGIAN 7)
export const ulumChapters = pgTable('ulum_chapters', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  orderIndex: integer('order_index').notNull(),
  title: text('title').notNull(),
  arabicTitle: text('arabic_title').notNull(),
  definition: text('definition').notNull(),
  historicalOverview: text('historical_overview').notNull(),
  detailedExplanation: text('detailed_explanation').notNull(),
  exampleVerses: jsonb('example_verses').$type<Array<{
    verseKey: string;
    arabicText: string;
    note: string;
  }>>().default([]),
  scholarlyOpinions: jsonb('scholarly_opinions').$type<Array<{
    scholar: string;
    opinion: string;
    source: string;
  }>>().default([]),
  bookReferences: jsonb('book_references').$type<string[]>().default([]),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 12. Classical References Library (BAGIAN 13)
export const quranReferences = pgTable('quran_references', {
  id: serial('id').primaryKey(),
  category: text('category').notNull(), // Kitab Tafsir | Kitab Ulumul Qur'an | Kamus & Bahasa
  title: text('title').notNull(),
  arabicTitle: text('arabic_title'),
  author: text('author').notNull(),
  language: text('language').notNull(),
  publisher: text('publisher'),
  edition: text('edition'),
  volumes: text('volumes'),
  chapterScope: text('chapter_scope'),
  sourceUrl: text('source_url'),
  accessLicenseStatus: text('access_license_status').notNull(),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  contentAvailability: text('content_availability').notNull(), // "Metadata & Kutipan Terverifikasi" | "Akses API Publik"
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 13. Qur'an Stories Encyclopedia (BAGIAN 9)
export const quranStories = pgTable('quran_stories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(), // Kisah Nabi & Rasul | Kisah Tokoh & Umat
  title: text('title').notNull(),
  arabicName: text('arabic_name'),
  relatedVerses: jsonb('related_verses').$type<string[]>().default([]),
  chronology: text('chronology').notNull(),
  figures: jsonb('figures').$type<string[]>().default([]),
  confirmedLocation: text('confirmed_location').notNull(),
  tafsirSummary: text('tafsir_summary').notNull(),
  hikmah: jsonb('hikmah').$type<string[]>().default([]),
  lessons: jsonb('lessons').$type<string[]>().default([]),
  references: jsonb('references').$type<string[]>().default([]),
  scholarlyDifferences: text('scholarly_differences').notNull(),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 14. Verse Relationships / Munasabah Graph (BAGIAN 10)
export const verseRelationships = pgTable('verse_relationships', {
  id: serial('id').primaryKey(),
  sourceVerseKey: text('source_verse_key').notNull(),
  targetVerseKey: text('target_verse_key').notNull(),
  relationshipType: text('relationship_type').notNull(), // munasabah_sequential | tafsir_bil_quran | takhsis_bayan | thematic_parallel | makki_madani_link | surah_pair
  title: text('title').notNull(),
  explanation: text('explanation').notNull(),
  sourceReference: text('source_reference').notNull(),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 15. Mushaf Editions (BAGIAN 12)
export const mushafEditions = pgTable('mushaf_editions', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  riwayat: text('riwayat').notNull(),
  rasm: text('rasm').notNull(),
  totalPages: integer('total_pages').notNull(),
  linesPerPage: text('lines_per_page').notNull(),
  totalVersesCount: integer('total_verses_count').notNull(),
  countingSystem: text('counting_system').notNull(), // Kufah | Bashrah | Madani | Syami | Makki
  publisher: text('publisher').notNull(),
  layoutNotes: text('layout_notes').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 16. Scholarly Opinions (Fiqh Mazhab & Arabic Linguistics & Qira'at)
export const scholarlyOpinions = pgTable('scholarly_opinions', {
  id: serial('id').primaryKey(),
  verseId: integer('verse_id')
    .references(() => verses.id, { onDelete: 'cascade' })
    .notNull(),
  domain: text('domain').notNull(), // fiqh | nahwu | balaghah | qiraat | makki_madani
  schoolOrScholar: text('school_or_scholar').notNull(), // Hanafi | Maliki | Syafi'i | Hanbali | Jumhur | etc.
  opinionSummary: text('opinion_summary').notNull(),
  dalil: text('dalil').notNull(),
  bookReference: text('book_reference').notNull(),
  verificationStatus: text('verification_status').notNull().default('VERIFIED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 17. User Workspace: Bookmarks, Personal Notes, Learning Progress
export const bookmarks = pgTable('bookmarks', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  verseKey: text('verse_key').notNull(),
  label: text('label'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const personalNotes = pgTable('personal_notes', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  verseKey: text('verse_key').notNull(),
  noteType: text('note_type').notNull().default('tadabbur'), // tadabbur | research | family | work
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningProgress = pgTable('learning_progress', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  moduleType: text('module_type').notNull(), // verse | surah | ulum | quiz
  itemKey: text('item_key').notNull(),
  score: integer('score'),
  completed: boolean('completed').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 18. Editorial Control & Verification Audit Log (BAGIAN 16 & 17)
export const editorialSubmissions = pgTable('editorial_submissions', {
  id: serial('id').primaryKey(),
  entityType: text('entity_type').notNull(), // verse | tafsir | asbab_nuzul | reference | hadith | Arabic_analysis
  entityKey: text('entity_key').notNull(), // e.g. "2:255"
  title: text('title').notNull(),
  proposedContent: jsonb('proposed_content').$type<Record<string, unknown>>().notNull(),
  sourceCitation: text('source_citation').notNull(),
  workflowStatus: text('workflow_status').notNull().default('DRAFT'), // DRAFT | REVIEW | VERIFIED | PUBLISHED
  submittedByUid: text('submitted_by_uid').notNull(),
  submittedByEmail: text('submitted_by_email').notNull(),
  reviewedByUid: text('reviewed_by_uid'),
  reviewNote: text('review_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const verificationRecords = pgTable('verification_records', {
  id: serial('id').primaryKey(),
  entityType: text('entity_type').notNull(),
  entityKey: text('entity_key').notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  reviewerUid: text('reviewer_uid').notNull(),
  reviewerEmail: text('reviewer_email').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  changeSummary: text('change_summary').notNull(),
  sourceVerified: text('source_verified'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Drizzle Relations
export const surahsRelations = relations(surahs, ({ many }) => ({
  verses: many(verses),
}));

export const versesRelations = relations(verses, ({ one, many }) => ({
  surah: one(surahs, {
    fields: [verses.surahId],
    references: [surahs.id],
  }),
  words: many(verseWords),
  tafsirs: many(tafsirEntries),
  asbab: many(asbabAlNuzul),
  opinions: many(scholarlyOpinions),
  themes: many(verseThemes),
}));

export const tafsirEntriesRelations = relations(tafsirEntries, ({ one }) => ({
  verse: one(verses, {
    fields: [tafsirEntries.verseId],
    references: [verses.id],
  }),
  source: one(tafsirSources, {
    fields: [tafsirEntries.sourceId],
    references: [tafsirSources.id],
  }),
}));

export const verseThemesRelations = relations(verseThemes, ({ one }) => ({
  verse: one(verses, {
    fields: [verseThemes.verseId],
    references: [verses.id],
  }),
  theme: one(quranThemes, {
    fields: [verseThemes.themeId],
    references: [quranThemes.id],
  }),
}));
