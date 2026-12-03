export interface TagDefinition {
  tag: string;
  label: string;
  styleHint: string;
  vocalBurst?: '<breath>' | '<gasp>' | '<laugh>';
  pauseMs?: number;
}

// Subtle, grounded vocal acting cues that preserve the narrator's clean natural voice
// without turning into gravelly growling or heavy panting.
const TAG_MAP: Record<string, TagDefinition> = {
  whispers: {
    tag: 'whispers',
    label: 'Whispers',
    styleHint: 'soft, quiet, close hushed whisper — clean and clear, no heavy panting',
  },
  whispering: {
    tag: 'whispering',
    label: 'Whispering',
    styleHint: 'soft, quiet, close hushed whisper — clean and clear, no heavy panting',
  },
  breathless: {
    tag: 'breathless',
    label: 'Breathless',
    styleHint: 'slightly rushed, tense, quietly shaken delivery — clear voice, no heavy panting',
  },
  shakily: {
    tag: 'shakily',
    label: 'Shakily',
    styleHint: 'subtle nervous unsteadiness in a quiet, realistic voice',
  },
  'voice trembling': {
    tag: 'voice trembling',
    label: 'Trembling',
    styleHint: 'subtle restrained emotional tremor, quiet and tense, natural Hindi delivery',
  },
  trembling: {
    tag: 'trembling',
    label: 'Trembling',
    styleHint: 'subtle restrained emotional tremor, quiet and tense',
  },
  somber: {
    tag: 'somber',
    label: 'Somber',
    styleHint: 'calm, quiet, grave reflective tone at natural conversational pace',
  },
  sighs: {
    tag: 'sighs',
    label: 'Sighs',
    styleHint: 'gentle light exhale, then calm subdued delivery',
    vocalBurst: '<breath>',
  },
  softly: {
    tag: 'softly',
    label: 'Softly',
    styleHint: 'soft, gentle, lowered conversational voice',
  },
  slowly: {
    tag: 'slowly',
    label: 'Slowly',
    styleHint: 'measured, slightly slower deliberate pacing with crisp clarity',
  },
  gasps: {
    tag: 'gasps',
    label: 'Gasps',
    styleHint: 'brief subtle startled catch of breath, then tense quiet delivery',
    vocalBurst: '<gasp>',
  },
  gasp: {
    tag: 'gasp',
    label: 'Gasp',
    styleHint: 'brief subtle startled catch of breath, then tense quiet delivery',
    vocalBurst: '<gasp>',
  },
  firmly: {
    tag: 'firmly',
    label: 'Firmly',
    styleHint: 'steady, clear, firm serious conviction',
  },
  confused: {
    tag: 'confused',
    label: 'Confused',
    styleHint: 'puzzled, slightly hesitant questioning tone',
  },
  hesitantly: {
    tag: 'hesitantly',
    label: 'Hesitantly',
    styleHint: 'cautious, measured, slightly uncertain delivery',
  },
  hushed: {
    tag: 'hushed',
    label: 'Hushed',
    styleHint: 'low, hushed, quiet cautious tone',
  },
  accusingly: {
    tag: 'accusingly',
    label: 'Accusingly',
    styleHint: 'sharp, direct, stunned accusing tone',
  },
  sadly: {
    tag: 'sadly',
    label: 'Sadly',
    styleHint: 'soft, quiet grief and emotional weight, natural and understated',
  },
  desperately: {
    tag: 'desperately',
    label: 'Desperately',
    styleHint: 'earnest, strained pleading tone — realistic and controlled, not shouting',
  },
  quietly: {
    tag: 'quietly',
    label: 'Quietly',
    styleHint: 'quiet, calm, intimate reflective tone',
  },
  intense: {
    tag: 'intense',
    label: 'Intense',
    styleHint: 'focused, gripping, serious storytelling emphasis',
  },
  chills: {
    tag: 'chills',
    label: 'Chills',
    styleHint: 'quiet, calm, subtly unsettling suspenseful delivery',
  },
  chilling: {
    tag: 'chilling',
    label: 'Chilling',
    styleHint: 'cool, calm, eerily composed low delivery — clean voice, no growling',
  },
  determinedly: {
    tag: 'determinedly',
    label: 'Determinedly',
    styleHint: 'firm, resolute, steady confident tone',
  },
  excitedly: {
    tag: 'excitedly',
    label: 'Excitedly',
    styleHint: 'brighter, hopeful, slightly faster urgent delivery',
  },
  relieved: {
    tag: 'relieved',
    label: 'Relieved',
    styleHint: 'calm, soft, quiet relief at natural pace',
  },
  eerie: {
    tag: 'eerie',
    label: 'Eerie',
    styleHint: 'calm, soft, eerily quiet matter-of-fact tone — no monster voice',
  },
  menacingly: {
    tag: 'menacingly',
    label: 'Menacingly',
    styleHint: 'cold, calm, low and quietly threatening — controlled and clear, never raspy or growling',
  },
  broken: {
    tag: 'broken',
    label: 'Broken',
    styleHint: 'soft, defeated, quietly grieving tone — realistic, no loud sobbing',
  },
  panicked: {
    tag: 'panicked',
    label: 'Panicked',
    styleHint: 'faster, anxious, urgent tone — crisp clear speech, no panting',
  },
  sinister: {
    tag: 'sinister',
    label: 'Sinister',
    styleHint: 'low, soft, quietly cold whispered tone — subtle and controlled',
  },
  serious: {
    tag: 'serious',
    label: 'Serious',
    styleHint: 'direct, calm, dead-serious conversational eye-contact delivery',
  },
  ominous: {
    tag: 'ominous',
    label: 'Ominous',
    styleHint: 'low, steady, understated suspenseful tone at natural pace',
  },
  coldly: {
    tag: 'coldly',
    label: 'Coldly',
    styleHint: 'flat, calm, quietly detached matter-of-fact delivery',
  },
  laughs: {
    tag: 'laughs',
    label: 'Laughs',
    styleHint: 'brief nervous hollow chuckle, then natural delivery',
    vocalBurst: '<laugh>',
  },
  'nervous laugh': {
    tag: 'nervous laugh',
    label: 'Nervous Laugh',
    styleHint: 'brief shaky nervous laugh, then natural delivery',
    vocalBurst: '<laugh>',
  },
  'long pause': {
    tag: 'long pause',
    label: 'Long Pause',
    styleHint: '',
    pauseMs: 1100,
  },
  pause: {
    tag: 'pause',
    label: 'Pause',
    styleHint: '',
    pauseMs: 500,
  },
};

export const QUICK_EXPRESSION_TAGS: ReadonlyArray<{ tag: string; label: string }> = [
  { tag: 'whispers', label: '[whispers]' },
  { tag: 'gasps', label: '[gasps]' },
  { tag: 'sighs', label: '[sighs]' },
  { tag: 'breathless', label: '[breathless]' },
  { tag: 'somber', label: '[somber]' },
  { tag: 'voice trembling', label: '[voice trembling]' },
  { tag: 'eerie', label: '[eerie]' },
  { tag: 'menacingly', label: '[menacingly]' },
  { tag: 'ominous', label: '[ominous]' },
  { tag: 'coldly', label: '[coldly]' },
  { tag: 'long pause', label: '[long pause]' },
];

const BRACKET_TAG_REGEX = /\[([a-zA-Z][a-zA-Z0-9\s-]{1,28})\]/g;

export function lookupTagDefinition(rawTag: string): TagDefinition {
  const key = rawTag.trim().toLowerCase().replace(/\s+/g, ' ');
  if (TAG_MAP[key]) {
    return TAG_MAP[key];
  }
  if (/pause|silence|beat/.test(key)) {
    return {
      tag: key,
      label: rawTag.trim(),
      styleHint: '',
      pauseMs: /long/.test(key) ? 1100 : 500,
    };
  }
  return {
    tag: key,
    label: rawTag.trim(),
    styleHint: `subtle ${key} delivery while keeping the narrator's natural clean voice`,
  };
}

export function extractExpressionTags(text: string): {
  totalCount: number;
  uniqueTags: string[];
} {
  const matches = Array.from(text.matchAll(BRACKET_TAG_REGEX));
  const seen = new Set<string>();
  for (const m of matches) {
    seen.add(m[1].trim().toLowerCase());
  }
  return {
    totalCount: matches.length,
    uniqueTags: Array.from(seen),
  };
}

export function stripExpressionTags(text: string): string {
  return text.replace(BRACKET_TAG_REGEX, '').replace(/[ \t]{2,}/g, ' ').trim();
}

export interface ParsedSpeechPart {
  text: string;
  style: string;
  tag?: string;
}

/**
 * Splits text immediately after a tag into:
 *   [0] the single immediate sentence or quoted dialogue governed by the tag
 *   [1] any remaining narrative text that should return cleanly to baseline style
 */
function splitFirstSentenceFromRemainder(text: string): [string, string] {
  const trimmed = text.trim();
  if (!trimmed) return ['', ''];

  // Scan character-by-character tracking open quotes so we never split mid-quote
  let inDoubleQuote = false;
  let inCurlyQuote = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '"') {
      inDoubleQuote = !inDoubleQuote;
    } else if (ch === '“') {
      inCurlyQuote = true;
    } else if (ch === '”') {
      inCurlyQuote = false;
    }

    if (ch === '\n' && !inDoubleQuote && !inCurlyQuote) {
      return [trimmed.slice(0, i).trim(), trimmed.slice(i + 1).trim()];
    }

    const isTerminator = ch === '।' || ch === '.' || ch === '!' || ch === '?';
    if (isTerminator) {
      // Skip ellipsis dots ("..." or "..")
      if (ch === '.' && (trimmed[i + 1] === '.' || trimmed[i - 1] === '.')) {
        continue;
      }

      // If this terminator is immediately followed by a closing quote, advance past the quote
      let endIdx = i + 1;
      while (
        endIdx < trimmed.length &&
        (trimmed[endIdx] === '"' || trimmed[endIdx] === '”' || trimmed[endIdx] === "'")
      ) {
        if (trimmed[endIdx] === '"') inDoubleQuote = !inDoubleQuote;
        if (trimmed[endIdx] === '”') inCurlyQuote = false;
        endIdx++;
      }

      if (!inDoubleQuote && !inCurlyQuote) {
        // Check if followed by whitespace or end of string
        if (endIdx >= trimmed.length || /\s/.test(trimmed[endIdx])) {
          return [trimmed.slice(0, endIdx).trim(), trimmed.slice(endIdx).trim()];
        }
      }
    } else if ((ch === '"' || ch === '”') && !inDoubleQuote && !inCurlyQuote) {
      // Closing quote without terminal punctuation inside (e.g. "तुम वो लापता बच्चा हो," काका ने कहा।)
      // Continue scanning until the attribution's sentence terminator.
      continue;
    }
  }

  return [trimmed, ''];
}

/**
 * Splits a tagged speech segment into ordered Gemini 3.8 TTS parts so each
 * `[tag]` applies ONLY to its immediate sentence/quote with subtle, grounded
 * vocal direction, then returns smoothly to the clean baseline narrator voice.
 */
export function parseTaggedSpeechParts(
  segmentText: string,
  baseStyle: string,
): ParsedSpeechPart[] {
  const parts: ParsedSpeechPart[] = [];
  let pendingTagDef: TagDefinition | null = null;
  let lastIndex = 0;

  const pushPart = (rawText: string, tagDef: TagDefinition | null) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;

    let finalText = cleaned;
    if (tagDef?.vocalBurst && !finalText.startsWith(tagDef.vocalBurst)) {
      finalText = `${tagDef.vocalBurst} ${finalText}`;
    }

    const combinedStyle = tagDef?.styleHint
      ? `${baseStyle} Subtle nuance for this line only: ${tagDef.styleHint}.`
      : baseStyle;

    // Merge consecutive parts that share the exact same style and have no new burst
    const prev = parts[parts.length - 1];
    if (prev && prev.style === combinedStyle && !tagDef?.vocalBurst) {
      prev.text = `${prev.text} ${finalText}`;
    } else {
      parts.push({
        text: finalText,
        style: combinedStyle,
        tag: tagDef?.tag,
      });
    }
  };

  const emitChunkWithTagScope = (rawSlice: string, tagDef: TagDefinition | null) => {
    const cleaned = rawSlice.trim();
    if (!cleaned) return;

    if (!tagDef) {
      pushPart(cleaned, null);
      return;
    }

    // Apply tag ONLY to the immediate sentence/quote; reset remaining text to clean baseline voice
    const [taggedSentence, remainder] = splitFirstSentenceFromRemainder(cleaned);
    if (taggedSentence) {
      pushPart(taggedSentence, tagDef);
    }
    if (remainder) {
      pushPart(remainder, null);
    }
  };

  for (const match of segmentText.matchAll(BRACKET_TAG_REGEX)) {
    const idx = match.index ?? 0;
    const before = segmentText.slice(lastIndex, idx);
    if (before.trim()) {
      emitChunkWithTagScope(before, pendingTagDef);
      pendingTagDef = null;
    }

    const def = lookupTagDefinition(match[1]);
    if (def.pauseMs) {
      pendingTagDef = null;
    } else {
      pendingTagDef = def;
    }

    lastIndex = idx + match[0].length;
  }

  const tail = segmentText.slice(lastIndex);
  if (tail.trim()) {
    emitChunkWithTagScope(tail, pendingTagDef);
  }

  if (parts.length === 0) {
    const fallback = stripExpressionTags(segmentText);
    if (fallback) {
      parts.push({ text: fallback, style: baseStyle });
    }
  }

  return parts;
}

export type SynthesisStep =
  | { type: 'speech'; text: string }
  | { type: 'pause'; durationMs: number };

/**
 * Splits a tagged script into synthesis steps while preserving explicit
 * `[long pause]` / `[pause]` cues as genuine silence steps.
 */
export function splitTaggedScriptIntoSteps(
  text: string,
  maxChars = 780,
): SynthesisStep[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const pauseRegex = /\[(long\s+pause|pause|silence)\]/gi;
  const rawBlocks: Array<{ type: 'speech'; text: string } | { type: 'pause'; durationMs: number }> = [];

  let lastIdx = 0;
  for (const match of trimmed.matchAll(pauseRegex)) {
    const idx = match.index ?? 0;
    const speechSlice = trimmed.slice(lastIdx, idx).trim();
    if (speechSlice) {
      rawBlocks.push({ type: 'speech', text: speechSlice });
    }
    const def = lookupTagDefinition(match[1]);
    rawBlocks.push({ type: 'pause', durationMs: def.pauseMs ?? 1000 });
    lastIdx = idx + match[0].length;
  }

  const remaining = trimmed.slice(lastIdx).trim();
  if (remaining) {
    rawBlocks.push({ type: 'speech', text: remaining });
  }

  const steps: SynthesisStep[] = [];

  for (const block of rawBlocks) {
    if (block.type === 'pause') {
      steps.push(block);
      continue;
    }

    const paragraphs = block.text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let current = '';

    const flushCurrent = () => {
      const val = current.trim();
      if (!val) return;
      steps.push({ type: 'speech', text: val });
      current = '';
    };

    for (const para of paragraphs) {
      if ((current + '\n\n' + para).trim().length <= maxChars) {
        current = current ? `${current}\n\n${para}` : para;
        continue;
      }

      if (current) {
        flushCurrent();
      }

      if (para.length <= maxChars) {
        current = para;
      } else {
        const sentences = para.split(/(?<=[।.!?]["”']?)\s+/);
        for (const sentence of sentences) {
          if ((current + ' ' + sentence).trim().length <= maxChars) {
            current = current ? `${current} ${sentence}` : sentence;
          } else {
            if (current) flushCurrent();
            if (sentence.length > maxChars) {
              const words = sentence.split(/\s+/);
              for (const w of words) {
                if ((current + ' ' + w).trim().length <= maxChars) {
                  current = current ? `${current} ${w}` : w;
                } else {
                  if (current) flushCurrent();
                  current = w;
                }
              }
            } else {
              current = sentence;
            }
          }
        }
      }
    }

    if (current) {
      flushCurrent();
    }
  }

  return steps;
}
