import React, { useMemo } from 'react';

export const QARI_OPTIONS = [
  { id: 'Alafasy_128kbps', name: 'Syaikh Mishary Rashid Alafasy' },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'Syaikh Abdurrahman As-Sudais' },
  { id: 'Husary_128kbps', name: 'Syaikh Mahmoud Khalil Al-Hussary' },
] as const;

export type WordSegment = [number, number, number]; // [wordPos1Based, startMs, endMs]

export interface VerseAudioTiming {
  audioUrl: string;
  segments: WordSegment[];
}

export interface AudioSegmentState {
  activeWordPos: number;
  completedUpToWord: number;
  maxWordPos: number;
  wordProgress: number;
}

export function resolveAudioSegmentState(
  currentTimeMs: number,
  _durationMs: number,
  segments: WordSegment[] | undefined,
  fallbackProgress: number
): AudioSegmentState {
  const safeFallback = Math.min(1, Math.max(0, Number.isFinite(fallbackProgress) ? fallbackProgress : 0));
  if (!segments || segments.length === 0) {
    return {
      activeWordPos: 0,
      completedUpToWord: 0,
      maxWordPos: 0,
      wordProgress: safeFallback,
    };
  }

  let maxWordPos = 1;
  let firstStartMs = Infinity;
  let lastEndMs = 0;

  for (const seg of segments) {
    if (seg[0] > maxWordPos) maxWordPos = seg[0];
    if (seg[1] < firstStartMs) firstStartMs = seg[1];
    if (seg[2] > lastEndMs) lastEndMs = seg[2];
  }

  const safeTimeMs = Number.isFinite(currentTimeMs) && currentTimeMs >= 0 ? currentTimeMs : 0;

  // Leading silence before Qari begins reciting word 1
  if (safeTimeMs < firstStartMs) {
    return {
      activeWordPos: 0,
      completedUpToWord: 0,
      maxWordPos,
      wordProgress: 0,
    };
  }

  // Finished reciting all timed words
  if (safeTimeMs >= lastEndMs) {
    return {
      activeWordPos: 0,
      completedUpToWord: maxWordPos,
      maxWordPos,
      wordProgress: 1,
    };
  }

  // Active word currently being recited
  for (let i = segments.length - 1; i >= 0; i--) {
    const [wordPos, startMs, endMs] = segments[i];
    if (safeTimeMs >= startMs && safeTimeMs < endMs) {
      const segDur = Math.max(endMs - startMs, 1);
      const frac = Math.min(1, Math.max(0, (safeTimeMs - startMs) / segDur));
      const completedUpToWord = Math.max(0, wordPos - 1);
      const wordProgress = Math.min(1, Math.max(0, (completedUpToWord + frac) / maxWordPos));
      return {
        activeWordPos: wordPos,
        completedUpToWord,
        maxWordPos,
        wordProgress,
      };
    }
  }

  // Inter-word breath/pause between two timed segments
  let completedUpToWord = 0;
  for (const [wordPos, , endMs] of segments) {
    if (endMs <= safeTimeMs && wordPos > completedUpToWord) {
      completedUpToWord = wordPos;
    }
  }

  return {
    activeWordPos: 0,
    completedUpToWord,
    maxWordPos,
    wordProgress: Math.min(1, Math.max(0, completedUpToWord / maxWordPos)),
  };
}

export function buildVerseAudioUrl(
  surahNum: number,
  verseNum: number,
  qariId: string,
  fallbackUrl?: string | null
): string {
  if (qariId === 'Alafasy_128kbps' && fallbackUrl) {
    return fallbackUrl;
  }
  const sPad = String(surahNum).padStart(3, '0');
  const aPad = String(verseNum).padStart(3, '0');
  return `https://everyayah.com/data/${qariId}/${sPad}${aPad}.mp3`;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface SyncedTranslationTextProps {
  text: string;
  isActive: boolean;
  progress: number; // 0..1
  variant?: 'light-card' | 'dark-card';
}

interface WordSpan {
  key: string;
  content: string;
  isSpace: boolean;
  startChar: number;
  endChar: number;
}

export const SyncedTranslationText: React.FC<SyncedTranslationTextProps> = ({
  text,
  isActive,
  progress,
  variant = 'light-card',
}) => {
  const { spans, totalChars } = useMemo(() => {
    const parts = text.split(/(\s+)/);
    let charPos = 0;
    const computed: WordSpan[] = parts.map((part, idx) => {
      const isSpace = /^\s+$/.test(part) || part.length === 0;
      const startChar = charPos;
      if (!isSpace) {
        charPos += part.length;
      }
      return {
        key: `${idx}-${part.slice(0, 8)}`,
        content: part,
        isSpace,
        startChar,
        endChar: charPos,
      };
    });
    return { spans: computed, totalChars: Math.max(charPos, 1) };
  }, [text]);

  if (!isActive) {
    return <>{text}</>;
  }

  const clampedProgress = Math.min(1, Math.max(0, progress));
  const cursor = clampedProgress * totalChars;

  return (
    <>
      {spans.map((span) => {
        if (span.isSpace) {
          return <React.Fragment key={span.key}>{span.content}</React.Fragment>;
        }

        const isCompleted = clampedProgress >= 0.985 || cursor >= span.endChar;
        const isCurrent =
          !isCompleted && clampedProgress > 0.002 && cursor >= span.startChar && cursor < span.endChar;

        let spanClass = '';
        if (variant === 'dark-card') {
          if (isCompleted) {
            spanClass = 'text-[#FFE08A] font-semibold transition-colors duration-150';
          } else if (isCurrent) {
            spanClass =
              'bg-[#C7A56B]/45 text-white font-bold rounded px-1 underline decoration-[#FFE08A] decoration-2 underline-offset-4 transition-colors duration-100';
          } else {
            spanClass = 'text-[#9AB5AA] transition-colors duration-150';
          }
        } else {
          if (isCompleted) {
            spanClass = 'text-[#055844] dark:text-[#F5DFB3] font-semibold transition-colors duration-150';
          } else if (isCurrent) {
            spanClass =
              'bg-[#C7A56B]/35 text-[#022C22] dark:bg-[#C7A56B]/40 dark:text-white font-bold rounded px-0.5 transition-colors duration-100';
          } else {
            spanClass = 'text-[#87968F] dark:text-[#78968B] transition-colors duration-150';
          }
        }

        return (
          <span key={span.key} className={spanClass}>
            {span.content}
          </span>
        );
      })}
    </>
  );
};

interface ArabicWordSpan {
  key: string;
  content: string;
  isSpace: boolean;
  isSymbol: boolean;
  wordIndex: number; // 1-based for real words (and attached trailing symbols)
  startWeight: number;
  endWeight: number;
}

interface SyncedArabicVerseTextProps {
  text: string;
  isActive: boolean;
  progress: number; // 0..1 fallback when segments unavailable
  variant?: 'light-card' | 'dark-card';
  segments?: WordSegment[];
  currentTimeMs?: number;
}

const ARABIC_COMBINING_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g;
const QURANIC_SYMBOL_ONLY_RE = /^[\u06D6-\u06ED\u06DE\u06E9۞۩۝]+$/;

export const SyncedArabicVerseText: React.FC<SyncedArabicVerseTextProps> = ({
  text,
  isActive,
  progress,
  variant = 'light-card',
  segments,
  currentTimeMs,
}) => {
  const { spans, totalWeight, totalRealWords } = useMemo(() => {
    const parts = text.split(/(\s+)/);
    let weightPos = 0;
    let lastWordStart = 0;
    let lastWordEnd = 0;
    let realWordCount = 0;

    const computed: ArabicWordSpan[] = parts.map((part, idx) => {
      const isSpace = /^\s+$/.test(part) || part.length === 0;
      if (isSpace) {
        return {
          key: `${idx}-sp`,
          content: part,
          isSpace: true,
          isSymbol: false,
          wordIndex: 0,
          startWeight: weightPos,
          endWeight: weightPos,
        };
      }

      const isSymbol = QURANIC_SYMBOL_ONLY_RE.test(part);
      if (isSymbol) {
        return {
          key: `${idx}-sym`,
          content: part,
          isSpace: false,
          isSymbol: true,
          wordIndex: realWordCount,
          startWeight: lastWordStart,
          endWeight: lastWordEnd,
        };
      }

      realWordCount += 1;
      const baseLen = part.replace(ARABIC_COMBINING_RE, '').length;
      const w = Math.max(baseLen, 2);
      const startWeight = weightPos;
      weightPos += w;
      lastWordStart = startWeight;
      lastWordEnd = weightPos;

      return {
        key: `${idx}-ar`,
        content: part,
        isSpace: false,
        isSymbol: false,
        wordIndex: realWordCount,
        startWeight,
        endWeight: weightPos,
      };
    });

    return {
      spans: computed,
      totalWeight: Math.max(weightPos, 1),
      totalRealWords: realWordCount,
    };
  }, [text]);

  if (!isActive) {
    return <>{text}</>;
  }

  const useExactSegments =
    Boolean(segments && segments.length > 0 && totalRealWords > 0 && typeof currentTimeMs === 'number');

  const segmentState = useExactSegments
    ? resolveAudioSegmentState(currentTimeMs ?? 0, 0, segments, progress)
    : null;

  let mappedActive = 0;
  let mappedCompleted = 0;
  if (segmentState && segmentState.maxWordPos > 0) {
    if (segmentState.maxWordPos === totalRealWords) {
      mappedActive = segmentState.activeWordPos;
      mappedCompleted = segmentState.completedUpToWord;
    } else {
      mappedActive =
        segmentState.activeWordPos > 0
          ? Math.min(
              totalRealWords,
              Math.max(
                1,
                Math.round(((segmentState.activeWordPos - 0.5) / segmentState.maxWordPos) * totalRealWords + 0.5)
              )
            )
          : 0;
      mappedCompleted =
        segmentState.completedUpToWord >= segmentState.maxWordPos
          ? totalRealWords
          : Math.floor((segmentState.completedUpToWord / segmentState.maxWordPos) * totalRealWords);
    }
  }

  const clampedProgress = Math.min(1, Math.max(0, progress));
  const cursor = clampedProgress * totalWeight;

  return (
    <>
      {spans.map((span) => {
        if (span.isSpace) {
          return <React.Fragment key={span.key}>{span.content}</React.Fragment>;
        }

        let isCompleted = false;
        let isCurrent = false;

        if (segmentState) {
          if (span.wordIndex > 0) {
            isCompleted = span.wordIndex <= mappedCompleted;
            isCurrent = !isCompleted && mappedActive > 0 && span.wordIndex === mappedActive;
          }
        } else {
          isCompleted = clampedProgress >= 0.985 || cursor >= span.endWeight;
          isCurrent =
            !isCompleted &&
            clampedProgress > 0.002 &&
            cursor >= span.startWeight &&
            cursor < span.endWeight;
        }

        let spanClass = '';
        if (variant === 'dark-card') {
          if (isCompleted) {
            spanClass = 'text-[#FFE08A] transition-colors duration-150';
          } else if (isCurrent && !span.isSymbol) {
            spanClass =
              'bg-[#C7A56B]/45 text-white rounded-md px-2 py-0.5 ring-1 ring-[#FFE08A]/75 shadow-[0_0_16px_rgba(255,224,138,0.4)] transition-colors duration-100';
          } else if (isCurrent && span.isSymbol) {
            spanClass = 'text-[#FFE08A] transition-colors duration-150';
          } else {
            spanClass = 'text-[#9AB5AA] transition-colors duration-150';
          }
        } else {
          if (isCompleted) {
            spanClass = 'text-[#065F46] dark:text-[#FFE08A] transition-colors duration-150';
          } else if (isCurrent && !span.isSymbol) {
            spanClass =
              'bg-[#C7A56B]/35 text-[#022C22] dark:bg-[#C7A56B]/45 dark:text-white rounded-md px-1.5 shadow-[0_0_12px_rgba(199,165,107,0.35)] transition-colors duration-100';
          } else if (isCurrent && span.isSymbol) {
            spanClass = 'text-[#065F46] dark:text-[#FFE08A] transition-colors duration-150';
          } else {
            spanClass = 'text-[#8B9891] dark:text-[#7E9C90] transition-colors duration-150';
          }
        }

        return (
          <span key={span.key} className={spanClass}>
            {span.content}
          </span>
        );
      })}
    </>
  );
};
