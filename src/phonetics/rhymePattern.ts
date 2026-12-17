/**
 * Advanced rhyme matcher.
 *
 * Turns a word's CMU pronunciation into a sound pattern (according to the
 * user's advanced settings) and tests dictionary pronunciations against it.
 *
 * Pipeline:
 *   1. read the query pronunciation(s)
 *   2. extract the part of it to match (end rhyme, last syllable, vowels, ...)
 *   3. optionally reverse that piece
 *   4. turn each phoneme into a matcher (exact / voicing mate / family / any),
 *      dropping phonemes whose class is set to "deleted"
 *   5. compare vowels with the chosen stress sensitivity
 *   6. allow extra sounds between pattern elements
 *   7. anchor the pattern (start / inside / end / whole) and choose which
 *      extra sounds may sit at an anchored edge
 *   8. keep a word if any (or only its first) pronunciation matches
 *   9. classify every match and drop excluded rhyme types
 */

export type SoundExtractor =
  | 'endRhyme'
  | 'lastSyllable'
  | 'lastTwoSyllables'
  | 'lastThreeSyllables'
  | 'vowels'
  | 'consonants'
  | 'firstSyllable'
  | 'wholeWord';
export type PhonemeOrder = 'normal' | 'reversed';
export type ConsonantMatch = 'exact' | 'voicing' | 'family' | 'any' | 'deleted';
export type VowelMatch = 'exact' | 'shifted' | 'any' | 'deleted';
export type StressSensitivity = 'ignore' | 'stressedUnstressed' | 'exact';
export type SoundClass = 'none' | 'consonants' | 'vowels' | 'any';
export type AnchorPosition = 'start' | 'inside' | 'end' | 'whole';
export type RhymeType =
  | 'identical'
  | 'perfect'
  | 'slant'
  | 'assonance'
  | 'consonance'
  | 'other';
export type RhymePresetId =
  | 'classic'
  | 'perfect'
  | 'slant'
  | 'assonance'
  | 'consonance'
  | 'multi'
  | 'custom';

export interface AdvancedRhymeSettings {
  preset: RhymePresetId;
  extractor: SoundExtractor;
  order: PhonemeOrder;
  consonantMatch: ConsonantMatch;
  vowelMatch: VowelMatch;
  stress: StressSensitivity;
  allowBetween: SoundClass;
  anchor: AnchorPosition;
  anchorEdge: SoundClass;
  checkAllPronunciations: boolean;
  exclude: RhymeType[];
}

export const RHYME_TYPES: RhymeType[] = [
  'identical',
  'perfect',
  'slant',
  'assonance',
  'consonance',
  'other',
];

type PresetValues = Omit<AdvancedRhymeSettings, 'preset'>;

const PERFECT_VALUES: PresetValues = {
  extractor: 'endRhyme',
  order: 'normal',
  consonantMatch: 'exact',
  vowelMatch: 'exact',
  stress: 'ignore',
  allowBetween: 'none',
  anchor: 'end',
  anchorEdge: 'none',
  checkAllPronunciations: true,
  exclude: ['identical'],
};

export const RHYME_PRESETS: Record<Exclude<RhymePresetId, 'custom'>, PresetValues> = {
  // "Classic" is the original perfect + slant finder. Its control values
  // mirror the Perfect preset so the panel shows something sensible.
  classic: PERFECT_VALUES,
  perfect: PERFECT_VALUES,
  slant: {
    ...PERFECT_VALUES,
    consonantMatch: 'family',
    vowelMatch: 'shifted',
    allowBetween: 'consonants',
    anchorEdge: 'consonants',
    exclude: ['identical', 'perfect'],
  },
  assonance: {
    ...PERFECT_VALUES,
    consonantMatch: 'deleted',
    allowBetween: 'consonants',
    anchorEdge: 'consonants',
    exclude: ['identical', 'perfect'],
  },
  consonance: {
    ...PERFECT_VALUES,
    vowelMatch: 'any',
    exclude: ['identical', 'perfect'],
  },
  multi: {
    ...PERFECT_VALUES,
    extractor: 'lastTwoSyllables',
    consonantMatch: 'voicing',
  },
};

export const DEFAULT_RHYME_SETTINGS: AdvancedRhymeSettings = {
  preset: 'classic',
  ...RHYME_PRESETS.classic,
};

export function settingsForPreset(preset: RhymePresetId, current: AdvancedRhymeSettings): AdvancedRhymeSettings {
  if (preset === 'custom') return { ...current, preset: 'custom' };
  return { preset, ...RHYME_PRESETS[preset], exclude: [...RHYME_PRESETS[preset].exclude] };
}

const ENUMS = {
  extractor: ['endRhyme', 'lastSyllable', 'lastTwoSyllables', 'lastThreeSyllables', 'vowels', 'consonants', 'firstSyllable', 'wholeWord'],
  order: ['normal', 'reversed'],
  consonantMatch: ['exact', 'voicing', 'family', 'any', 'deleted'],
  vowelMatch: ['exact', 'shifted', 'any', 'deleted'],
  stress: ['ignore', 'stressedUnstressed', 'exact'],
  allowBetween: ['none', 'consonants', 'vowels', 'any'],
  anchor: ['start', 'inside', 'end', 'whole'],
  anchorEdge: ['none', 'consonants', 'vowels', 'any'],
  preset: ['classic', 'perfect', 'slant', 'assonance', 'consonance', 'multi', 'custom'],
} as const;

/** Validates settings read from storage, falling back to defaults field by field. */
export function sanitizeRhymeSettings(raw: unknown): AdvancedRhymeSettings {
  const out: AdvancedRhymeSettings = { ...DEFAULT_RHYME_SETTINGS, exclude: [...DEFAULT_RHYME_SETTINGS.exclude] };
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(ENUMS) as Array<keyof typeof ENUMS>) {
    const value = obj[key];
    if (typeof value === 'string' && (ENUMS[key] as readonly string[]).includes(value)) {
      (out as unknown as Record<string, unknown>)[key] = value;
    }
  }
  if (typeof obj.checkAllPronunciations === 'boolean') {
    out.checkAllPronunciations = obj.checkAllPronunciations;
  }
  if (Array.isArray(obj.exclude)) {
    out.exclude = RHYME_TYPES.filter((t) => (obj.exclude as unknown[]).includes(t));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Phoneme helpers
// ---------------------------------------------------------------------------

const VOWEL_RE = /^(AA|AE|AH|AO|AW|AY|EH|ER|EY|IH|IY|OW|OY|UH|UW)[012]?$/;

export function isVowel(p: string): boolean {
  return VOWEL_RE.test(p);
}

function base(p: string): string {
  return p.replace(/[012]$/, '');
}

function stressOf(p: string): string {
  const m = /[012]$/.exec(p);
  return m ? m[0] : '0';
}

const VOICING_MATES: Record<string, string> = {
  P: 'B', B: 'P',
  T: 'D', D: 'T',
  K: 'G', G: 'K',
  F: 'V', V: 'F',
  TH: 'DH', DH: 'TH',
  S: 'Z', Z: 'S',
  SH: 'ZH', ZH: 'SH',
  CH: 'JH', JH: 'CH',
};

const CONSONANT_FAMILIES: Record<string, string> = {
  P: 'stop', B: 'stop', T: 'stop', D: 'stop', K: 'stop', G: 'stop',
  F: 'fric', V: 'fric', TH: 'fric', DH: 'fric', S: 'fric', Z: 'fric',
  SH: 'fric', ZH: 'fric', HH: 'fric',
  CH: 'affr', JH: 'affr',
  M: 'nasal', N: 'nasal', NG: 'nasal',
  L: 'liquid', R: 'liquid',
  W: 'glide', Y: 'glide',
};

/** Vowels a listener hears as close neighbours (tongue position / glide). */
const VOWEL_NEIGHBOURS: Record<string, string[]> = {
  IY: ['IH', 'EY'],
  IH: ['IY', 'EH'],
  EY: ['EH', 'IY', 'AY'],
  EH: ['IH', 'EY', 'AE'],
  AE: ['EH', 'AA'],
  AA: ['AO', 'AH', 'AE'],
  AO: ['AA', 'OW'],
  AH: ['AA', 'ER', 'UH'],
  ER: ['AH'],
  OW: ['AO', 'UW'],
  UH: ['UW', 'AH'],
  UW: ['UH', 'OW'],
  AY: ['AA', 'EY'],
  AW: ['AA', 'OW'],
  OY: ['AO', 'OW'],
};

function consonantMatches(pattern: string, cand: string, mode: ConsonantMatch): boolean {
  if (mode === 'any') return true;
  if (pattern === cand) return true;
  if (mode === 'exact' || mode === 'deleted') return false;
  if (VOICING_MATES[pattern] === cand) return true;
  if (mode === 'voicing') return false;
  return CONSONANT_FAMILIES[pattern] !== undefined && CONSONANT_FAMILIES[pattern] === CONSONANT_FAMILIES[cand];
}

function stressMatches(pattern: string, cand: string, mode: StressSensitivity): boolean {
  if (mode === 'ignore') return true;
  const a = stressOf(pattern);
  const b = stressOf(cand);
  if (mode === 'exact') return a === b;
  return (a !== '0') === (b !== '0');
}

function vowelMatches(
  pattern: string,
  cand: string,
  mode: VowelMatch,
  stress: StressSensitivity
): boolean {
  if (!stressMatches(pattern, cand, stress)) return false;
  if (mode === 'any') return true;
  const a = base(pattern);
  const b = base(cand);
  if (a === b) return true;
  if (mode === 'shifted') return VOWEL_NEIGHBOURS[a]?.includes(b) ?? false;
  return false;
}

function inClass(p: string, cls: SoundClass): boolean {
  if (cls === 'any') return true;
  if (cls === 'none') return false;
  return cls === 'vowels' ? isVowel(p) : !isVowel(p);
}

// ---------------------------------------------------------------------------
// Steps 2–4: build the pattern
// ---------------------------------------------------------------------------

function vowelIndices(phonemes: string[]): number[] {
  const out: number[] = [];
  phonemes.forEach((p, i) => {
    if (isVowel(p)) out.push(i);
  });
  return out;
}

export function extractSounds(phonemes: string[], extractor: SoundExtractor): string[] {
  const vowels = vowelIndices(phonemes);
  switch (extractor) {
    case 'endRhyme': {
      let idx = -1;
      for (const digit of ['1', '2']) {
        for (let i = phonemes.length - 1; i >= 0; i--) {
          if (isVowel(phonemes[i]) && phonemes[i].endsWith(digit)) {
            idx = i;
            break;
          }
        }
        if (idx >= 0) break;
      }
      if (idx < 0) idx = vowels.length ? vowels[vowels.length - 1] : 0;
      return phonemes.slice(idx);
    }
    case 'lastSyllable':
    case 'lastTwoSyllables':
    case 'lastThreeSyllables': {
      const n = extractor === 'lastSyllable' ? 1 : extractor === 'lastTwoSyllables' ? 2 : 3;
      if (vowels.length === 0) return [...phonemes];
      const idx = vowels[Math.max(0, vowels.length - n)];
      return phonemes.slice(idx);
    }
    case 'firstSyllable': {
      if (vowels.length === 0) return [...phonemes];
      return phonemes.slice(0, vowels[0] + 1);
    }
    case 'vowels':
      return phonemes.filter(isVowel);
    case 'consonants':
      return phonemes.filter((p) => !isVowel(p));
    case 'wholeWord':
    default:
      return [...phonemes];
  }
}

/** The sequence of sounds (after extraction, ordering and deletion) a candidate must contain. */
export function buildPattern(phonemes: string[], settings: AdvancedRhymeSettings): string[] {
  let piece = extractSounds(phonemes, settings.extractor);
  if (settings.order === 'reversed') piece = [...piece].reverse();
  return piece.filter((p) =>
    isVowel(p) ? settings.vowelMatch !== 'deleted' : settings.consonantMatch !== 'deleted'
  );
}

/** For vowel-only / consonant-only extractors, candidates are compared on the same projection. */
function projectCandidate(phonemes: string[], extractor: SoundExtractor): string[] {
  if (extractor === 'vowels') return phonemes.filter(isVowel);
  if (extractor === 'consonants') return phonemes.filter((p) => !isVowel(p));
  return phonemes;
}

// ---------------------------------------------------------------------------
// Steps 5–7: match a candidate pronunciation against the pattern
// ---------------------------------------------------------------------------

export function matchesPattern(
  pattern: string[],
  candidatePhonemes: string[],
  settings: AdvancedRhymeSettings
): boolean {
  if (pattern.length === 0) return false;
  const cand = projectCandidate(candidatePhonemes, settings.extractor);
  if (cand.length === 0) return false;

  const anchorStart = settings.anchor === 'start' || settings.anchor === 'whole';
  const anchorEnd = settings.anchor === 'end' || settings.anchor === 'whole';

  const elementMatches = (pat: string, c: string): boolean => {
    const pv = isVowel(pat);
    if (pv !== isVowel(c)) return false;
    return pv
      ? vowelMatches(pat, c, settings.vowelMatch, settings.stress)
      : consonantMatches(pat, c, settings.consonantMatch);
  };

  const tailAllowed = (from: number): boolean => {
    for (let i = from; i < cand.length; i++) {
      if (!inClass(cand[i], settings.anchorEdge)) return false;
    }
    return true;
  };

  const matchFrom = (pi: number, ci: number): boolean => {
    if (pi === pattern.length) {
      return anchorEnd ? tailAllowed(ci) : true;
    }
    if (ci >= cand.length) return false;
    if (elementMatches(pattern[pi], cand[ci]) && matchFrom(pi + 1, ci + 1)) {
      return true;
    }
    // Extra sound between two pattern elements
    if (pi > 0 && inClass(cand[ci], settings.allowBetween)) {
      return matchFrom(pi, ci + 1);
    }
    return false;
  };

  for (let start = 0; start < cand.length; start++) {
    if (matchFrom(0, start)) return true;
    // With a start anchor, only skip leading sounds the anchor edge allows
    if (anchorStart && !inClass(cand[start], settings.anchorEdge)) break;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Step 9: classify a match
// ---------------------------------------------------------------------------

/** The candidate's sounds from the vowel that lines up with the start of the query's rhyme tail. */
function alignedTail(candPhonemes: string[], vowelCount: number): string[] {
  const vowels = vowelIndices(candPhonemes);
  if (vowels.length === 0) return candPhonemes.map(base);
  const idx = vowels[Math.max(0, vowels.length - Math.max(1, vowelCount))];
  return candPhonemes.slice(idx).map(base);
}

/**
 * Classifies how `cand` rhymes with `query`, independent of the search settings:
 * identical (same word or same sounds), perfect (same stressed tail),
 * slant (same vowels, consonants are close relatives), assonance (same vowels),
 * consonance (same consonants), other.
 */
export function classifyRhyme(
  queryWord: string,
  queryPhonemes: string[],
  candWord: string,
  candPhonemes: string[]
): RhymeType {
  if (queryWord === candWord) return 'identical';
  if (queryPhonemes.map(base).join(' ') === candPhonemes.map(base).join(' ')) return 'identical';

  const qt = extractSounds(queryPhonemes, 'endRhyme').map(base);
  const ct = alignedTail(candPhonemes, qt.filter(isVowel).length);
  if (qt.join(' ') === ct.join(' ')) return 'perfect';

  const qv = qt.filter(isVowel).join(' ');
  const cv = ct.filter(isVowel).join(' ');
  const qc = qt.filter((p) => !isVowel(p));
  const cc = ct.filter((p) => !isVowel(p));

  if (qv === cv) {
    const close =
      qc.length === cc.length &&
      qc.every((p, i) => consonantMatches(p, cc[i], 'family'));
    return close ? 'slant' : 'assonance';
  }
  if (qc.length > 0 && qc.join(' ') === cc.join(' ')) return 'consonance';
  return 'other';
}
