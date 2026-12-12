import React from 'react';

export function normalizeArabicForHighlight(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

function normalizeArabicSkeleton(input: string): string {
  return normalizeArabicForHighlight(input).replace(/[اوي]/g, '');
}

const ARABIC_SYMBOL_ONLY_RE = /^[\u06D6-\u06ED\u06DE\u06E9۞۩]+$/;

export function renderHighlightedArabicVerse(
  textUthmani: string,
  textSimple: string,
  query: string
): React.ReactNode {
  const q = query.trim();
  const isArabicQuery = Boolean(q && /[\u0600-\u06FF]/.test(q));
  if (!isArabicQuery) {
    return textUthmani;
  }

  const qTokens = q
    .split(/\s+/)
    .map(normalizeArabicForHighlight)
    .filter(Boolean);
  if (qTokens.length === 0) {
    return textUthmani;
  }

  const parts = textUthmani.split(/(\s+)/);
  const wordPartIndices: number[] = [];
  const normUthmaniWords: string[] = [];

  parts.forEach((p, idx) => {
    if (!/^\s+$/.test(p) && p.length > 0 && !ARABIC_SYMBOL_ONLY_RE.test(p)) {
      wordPartIndices.push(idx);
      normUthmaniWords.push(normalizeArabicForHighlight(p));
    }
  });

  const simpleWords = textSimple
    .split(/\s+/)
    .filter((w) => w.length > 0 && !ARABIC_SYMBOL_ONLY_RE.test(w))
    .map(normalizeArabicForHighlight);
  const simpleAligned = simpleWords.length === normUthmaniWords.length;
  const simpleHasQuery = (qt: string) => simpleWords.some((sw) => sw.includes(qt));

  const tokenMatches = (wordIdx: number, qt: string): boolean => {
    const uth = normUthmaniWords[wordIdx] || '';
    if (uth.includes(qt)) return true;

    const cleanUth = uth.replace(/^[\u06D6-\u06ED۞۩]+|[\u06D6-\u06ED۞۩]+$/g, '');
    if (cleanUth.includes(qt)) return true;

    if (simpleAligned && simpleWords[wordIdx]?.includes(qt)) {
      return true;
    }

    if (qt.length >= 3 && simpleHasQuery(qt)) {
      const uthSkel = normalizeArabicSkeleton(cleanUth);
      const qtSkel = normalizeArabicSkeleton(qt);
      if (qtSkel.length >= 2 && uthSkel.includes(qtSkel)) {
        return true;
      }
    }
    return false;
  };

  const matchedPartIndices = new Set<number>();

  if (qTokens.length === 1) {
    const target = qTokens[0];
    normUthmaniWords.forEach((_, i) => {
      if (tokenMatches(i, target)) {
        matchedPartIndices.add(wordPartIndices[i]);
      }
    });
  } else {
    for (let i = 0; i <= normUthmaniWords.length - qTokens.length; i++) {
      const phraseMatches = qTokens.every((qt, offset) =>
        tokenMatches(i + offset, qt)
      );
      if (phraseMatches) {
        for (let offset = 0; offset < qTokens.length; offset++) {
          matchedPartIndices.add(wordPartIndices[i + offset]);
        }
      }
    }
    if (matchedPartIndices.size === 0) {
      normUthmaniWords.forEach((_, i) => {
        if (qTokens.some((qt) => qt.length >= 2 && tokenMatches(i, qt))) {
          matchedPartIndices.add(wordPartIndices[i]);
        }
      });
    }
  }

  if (matchedPartIndices.size === 0) {
    return textUthmani;
  }

  return parts.map((part, idx) =>
    matchedPartIndices.has(idx) ? (
      <mark
        key={idx}
        className="bg-emerald-900/70 text-[#FFE45E] font-bold rounded-md px-2 py-0.5 ring-1 ring-[#FFE45E]/70 shadow-[0_0_16px_rgba(255,228,94,0.48),0_0_8px_rgba(74,222,128,0.28)]"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function renderHighlightedTranslationText(
  text: string,
  query: string
): React.ReactNode {
  const q = query.trim();
  if (!q || /[\u0600-\u06FF]/.test(q) || /^\d+:\d+$/.test(q)) return text;

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return text;
  const regex = new RegExp(`(${escaped})`, 'gi');
  const segments = text.split(regex);

  if (segments.length <= 1) return text;

  return segments.map((seg, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="bg-emerald-900/70 text-[#FFE45E] font-bold rounded px-1.5 py-0.5 ring-1 ring-[#FFE45E]/70 shadow-[0_0_12px_rgba(255,228,94,0.4)]"
      >
        {seg}
      </mark>
    ) : (
      <React.Fragment key={idx}>{seg}</React.Fragment>
    )
  );
}

export function findMatchingWordPosition(
  words: Array<{
    position: number;
    textUthmani: string;
    textImlaei: string;
    textClean: string;
    translationId: string | null;
    translationEn: string | null;
  }>,
  query: string
): number | null {
  const q = query.trim();
  if (!q || /^\d+:\d+$/.test(q)) return null;

  if (/[\u0600-\u06FF]/.test(q)) {
    const qTokens = q.split(/\s+/).map(normalizeArabicForHighlight).filter(Boolean);
    for (const qt of qTokens) {
      const qtSkel = normalizeArabicSkeleton(qt);
      const found = words.find((w) => {
        const clean = normalizeArabicForHighlight(w.textClean || w.textImlaei || w.textUthmani);
        if (clean.includes(qt)) return true;
        if (qtSkel.length >= 2 && normalizeArabicSkeleton(clean).includes(qtSkel)) return true;
        return false;
      });
      if (found) return found.position;
    }
    return null;
  }

  const lower = q.toLowerCase();
  const foundByTrans = words.find(
    (w) =>
      w.translationId?.toLowerCase().includes(lower) ||
      w.translationEn?.toLowerCase().includes(lower)
  );
  return foundByTrans ? foundByTrans.position : null;
}
