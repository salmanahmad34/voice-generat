import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { normalizeNumbersForSpeech } from './shared/numberNormalizer.ts';
import {
  parseTaggedSpeechParts,
  stripExpressionTags,
} from './shared/tagParser.ts';
import type {
  GenerateSpeechRequest,
  LanguageMode,
  PrebuiltVoiceName,
} from './shared/ttsConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_VOICES = new Set<PrebuiltVoiceName>(['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr']);

function getAiClient(apiVersion: 'v1beta' | 'v1alpha' = 'v1beta'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function splitScriptIntoChunks(text: string, maxChars = 1600): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return [trimmed];

  const sentences = trimmed.split(/(?<=[।.!?])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if ((current + ' ' + sentence).trim().length > maxChars) {
      if (current.trim()) {
        chunks.push(current.trim());
        current = '';
      }
      if (sentence.length > maxChars) {
        // Hard split on commas or spaces if a single sentence is huge
        const words = sentence.split(/\s+/);
        for (const word of words) {
          if ((current + ' ' + word).trim().length > maxChars) {
            if (current.trim()) chunks.push(current.trim());
            current = word;
          } else {
            current = current ? `${current} ${word}` : word;
          }
        }
      } else {
        current = sentence;
      }
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks.length > 0 ? chunks : [trimmed];
}

function concatenateWavBuffers(wavBuffers: Buffer[]): Buffer {
  if (wavBuffers.length === 1) return wavBuffers[0];

  const first = wavBuffers[0];
  if (first.length < 44 || first.toString('ascii', 0, 4) !== 'RIFF') {
    return Buffer.concat(wavBuffers);
  }

  // Locate the 'data' subchunk offset in the first WAV header (usually byte 36)
  let dataOffset = 12;
  while (dataOffset + 8 <= first.length) {
    const chunkId = first.toString('ascii', dataOffset, dataOffset + 4);
    const chunkSize = first.readUInt32LE(dataOffset + 4);
    if (chunkId === 'data') {
      break;
    }
    dataOffset += 8 + chunkSize;
  }

  const headerSize = dataOffset + 8 <= first.length ? dataOffset + 8 : 44;
  const header = Buffer.from(first.subarray(0, headerSize));
  const pcmSegments: Buffer[] = [first.subarray(headerSize)];

  for (let i = 1; i < wavBuffers.length; i++) {
    const buf = wavBuffers[i];
    if (buf.length > 44 && buf.toString('ascii', 0, 4) === 'RIFF') {
      let offset = 12;
      while (offset + 8 <= buf.length) {
        const id = buf.toString('ascii', offset, offset + 4);
        const size = buf.readUInt32LE(offset + 4);
        if (id === 'data') {
          offset += 8;
          break;
        }
        offset += 8 + size;
      }
      pcmSegments.push(buf.subarray(offset < buf.length ? offset : 44));
    } else {
      pcmSegments.push(buf);
    }
  }

  const combinedPcm = Buffer.concat(pcmSegments);
  const totalWavSize = header.length + combinedPcm.length;

  // Update RIFF chunk size (total - 8) and data subchunk size
  header.writeUInt32LE(totalWavSize - 8, 4);
  header.writeUInt32LE(combinedPcm.length, header.length - 4);

  return Buffer.concat([header, combinedPcm]);
}

function estimateWavDurationSeconds(wavBuffer: Buffer): number {
  if (wavBuffer.length <= 44 || wavBuffer.toString('ascii', 0, 4) !== 'RIFF') {
    // Fallback for 24kHz 16-bit mono
    return Math.max(0.5, wavBuffer.length / (24000 * 2));
  }
  const byteRate = wavBuffer.readUInt32LE(28) || 48000;
  const pcmBytes = wavBuffer.length - 44;
  return Number((pcmBytes / byteRate).toFixed(2));
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isDailyQuota = /exceeded your current quota|free_tier_requests/i.test(msg);
      const isTransient = !isDailyQuota && /429|500|502|503|504|UNAVAILABLE|RESOURCE_EXHAUSTED|ECONNRESET|high demand/i.test(msg);
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function extractReadableErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Not a JSON string
  }
  return raw;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = extractReadableErrorMessage(err);

  if (rawMessage === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured in environment secrets.',
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(rawMessage)) {
    return {
      status: 403,
      message: 'API key permission error. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|exceeded your current quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Gemini TTS rate/quota limit reached for your API key. Please wait a moment or check your Gemini API quota.',
    };
  }
  if (/NOT_FOUND|404/i.test(rawMessage)) {
    return {
      status: 404,
      message: 'Requested TTS model was not found or is currently unavailable.',
    };
  }

  return {
    status: 500,
    message: rawMessage || 'Failed to generate voiceover audio.',
  };
}

function buildEffectiveStylePrompt(
  baseStyle: string,
  language: LanguageMode,
  paceHint?: 'slower' | 'normal' | 'faster',
): string {
  const languageGuide =
    language === 'hindi'
      ? 'Speak in natural, clear Indian Hindi pronunciation with authentic Devanagari phonetics.'
      : language === 'english'
        ? 'Speak in clear, studio-quality Indian-neutral English with crisp articulation.'
        : 'Speak in natural conversational Indian Hinglish, blending Hindi and English phrases seamlessly without sounding robotic.';

  const hasExplicitPacing = /\bPacing:/i.test(baseStyle);
  const paceGuide =
    paceHint === 'slower'
      ? 'Deliver at a slightly slower, deliberate storytelling pace with clear pauses.'
      : paceHint === 'faster'
        ? 'Deliver at a brisk, energetic, crisp reel-style pace with continuous flow and no silent gaps between sentences.'
        : hasExplicitPacing
          ? ''
          : 'Deliver at a natural, tight storytelling pace with smooth, continuous transitions and no long silent gaps between sentences.';

  return `${baseStyle.trim()} ${languageGuide} ${paceGuide}`.trim();
}

function parseDualSpeakerLines(
  script: string,
  speaker1Style: string,
  speaker2Style: string,
): { speaker1: string; speaker2: string; parts: Array<{ text: string; speechMetadata: { speaker: string; style: string } }> } {
  const lines = script
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const detectedSpeakers: string[] = [];
  const parsed: Array<{ speaker: string; line: string }> = [];

  for (const line of lines) {
    const colonMatch = line.match(/^([A-Za-z\u0900-\u097F0-9 _-]{1,24}):\s*(.+)$/);
    if (colonMatch) {
      const spk = colonMatch[1].trim();
      const content = colonMatch[2].trim();
      if (!detectedSpeakers.includes(spk) && detectedSpeakers.length < 2) {
        detectedSpeakers.push(spk);
      }
      const assigned = detectedSpeakers.includes(spk) ? spk : detectedSpeakers[1] ?? spk;
      parsed.push({ speaker: assigned, line: `${assigned}: ${content}` });
    } else {
      const fallback = detectedSpeakers[0] ?? 'Narrator';
      if (!detectedSpeakers.includes(fallback)) detectedSpeakers.push(fallback);
      parsed.push({ speaker: fallback, line: `${fallback}: ${line}` });
    }
  }

  const speaker1 = detectedSpeakers[0] ?? 'Narrator';
  const speaker2 = detectedSpeakers[1] ?? (speaker1 === 'Host' ? 'Guest' : 'Co-Host');

  const parts = parsed.map((item) => {
    const base = item.speaker === speaker1 ? speaker1Style : speaker2Style;
    const colonIdx = item.line.indexOf(':');
    const prefix = colonIdx >= 0 ? item.line.slice(0, colonIdx + 1) : `${item.speaker}:`;
    const body = colonIdx >= 0 ? item.line.slice(colonIdx + 1).trim() : item.line;
    const parsedBody = parseTaggedSpeechParts(body, base);
    const mergedText = parsedBody.map((p) => p.text).join(' ').trim() || stripExpressionTags(body);
    const mergedStyle = parsedBody[0]?.style ?? base;
    return {
      text: `${prefix} ${mergedText}`,
      speechMetadata: {
        speaker: item.speaker,
        style: mergedStyle,
      },
    };
  });

  return { speaker1, speaker2, parts };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: 'gemini-3.8-flash-tts' });
  });

  app.post('/api/tts/polish', async (req: Request, res: Response) => {
    try {
      const { text, language = 'hinglish' } = req.body as {
        text?: string;
        language?: LanguageMode;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Please enter text to polish.' });
        return;
      }

      const ai = getAiClient();
      const targetGuidance =
        language === 'hindi'
          ? 'Keep the entire script in natural Hindi (Devanagari). Convert all numbers, currencies, percentages, years, and times into exact Hindi spoken words in Devanagari (e.g., 45 -> पैंतालीस, ₹500 -> पाँच सौ रुपये, 12.5% -> बारह दशमलव पाँच प्रतिशत).'
          : language === 'english'
            ? 'Keep the entire script in crisp English. Convert all numbers, currencies, percentages, and times into clear spoken English words (e.g., 45 -> forty-five, 10:30 AM -> ten thirty A M).'
            : 'Keep the Hinglish storytelling tone natural like a viral Indian explainer video. Convert numbers next to Hindi words into Devanagari Hindi number words (e.g., 2 rassiyan -> दो rassiyan, 45 minute -> पैंतालीस minute) and numbers next to English phrases into English words so TTS pronounces every number clearly.';

      const polishPrompt = `Prepare this voiceover script for text-to-speech narration.\n\nRules:\n1. ${targetGuidance}\n2. Add natural punctuation (commas, periods) and occasional <breath> tags only at dramatic storytelling pauses (at most 2–3 in the whole script).\n3. Preserve the exact meaning and never invent extra facts.\n4. Return ONLY the polished script text, no quotes or commentary.\n\nScript:\n${text.trim()}`;

      let response;
      try {
        response = await withRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: polishPrompt,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
        );
      } catch (err) {
        const msg = extractReadableErrorMessage(err);
        if (/high demand|503|UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(msg)) {
          response = await withRetry(() =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: polishPrompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            }),
          );
        } else {
          throw err;
        }
      }

      const polished = (response.text ?? '').trim();
      if (!polished) {
        res.status(500).json({ error: 'Could not polish the script. Try again.' });
        return;
      }

      res.json({ polishedText: polished });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tts/auto-tag', async (req: Request, res: Response) => {
    try {
      const {
        text,
        language = 'hindi',
        presetId = 'horror-voice',
      } = req.body as {
        text?: string;
        language?: LanguageMode;
        presetId?: string;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Please enter a script before auto-tagging.' });
        return;
      }
      if (text.length > 10000) {
        res.status(400).json({ error: 'Script exceeds the 10,000-character limit.' });
        return;
      }

      const ai = getAiClient();
      const isHorrorMode = presetId === 'horror-voice' || presetId === 'mystery-reel';

      const tagExamples = isHorrorMode
        ? '[breathless], [shakily], [somber], [sighs], [softly], [slowly], [gasps], [voice trembling], [whispers], [firmly], [confused], [hesitantly], [hushed], [accusingly], [sadly], [desperately], [quietly], [intense], [chills], [determinedly], [excitedly], [relieved], [eerie], [menacingly], [broken], [panicked], [chilling], [sinister], [serious], [ominous], [coldly], [long pause]'
        : '[softly], [slowly], [sighs], [gasps], [whispers], [firmly], [curiously], [excitedly], [seriously], [calmly], [dramatically], [intense], [quietly], [warmly], [confidently], [long pause]';

      const autoTagPrompt = `You are a cinematic Hindi/English voiceover director preparing a script for expressive TTS voice acting.

Task: Insert inline square-bracketed emotion and delivery tags directly into the script at the exact dramatic beats where the narrator's vocal tone, breath, or intensity should shift.

Allowed style of tags (lowercase English inside square brackets):
${tagExamples}

Strict rules:
1. Keep EVERY SINGLE WORD, sentence, paragraph break, language (${language}), and number from the original script 100% intact. Do NOT translate, summarize, add dialogue, or remove any words.
2. Place bracketed tags like [whispers], [gasps], [somber], [voice trembling], [eerie], [menacingly], [ominous] immediately before the sentence or dialogue phrase where that emotion starts.
3. Place [long pause] on its own line only at 1 or 2 major climactic suspense beats (for example, right before the final chilling punchline).
4. If the script already contains some [tags], refine or keep them cleanly without duplicating tags side-by-side.
5. Tag Density: Keep tagging tasteful and realistic — place a tag only at genuine emotional shifts or key dialogue lines (roughly 1 tag every 2–4 sentences), leaving normal narrative sentences untagged so the core storyteller voice stays clean, crisp, and natural. Avoid placing [gasps] or [sighs] back-to-back.
6. Return ONLY the tagged script text. No markdown code fences, no explanations, no quotes around the whole script.

Script:
${text.trim()}`;

      let response;
      try {
        response = await withRetry(
          () =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: autoTagPrompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            }),
          1,
        );
      } catch (err) {
        const msg = extractReadableErrorMessage(err);
        if (/high demand|503|429|quota|UNAVAILABLE|RESOURCE_EXHAUSTED|NOT_FOUND/i.test(msg)) {
          response = await withRetry(
            () =>
              ai.models.generateContent({
                model: 'gemini-3.1-flash-lite',
                contents: autoTagPrompt,
                config: {
                  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                },
              }),
            1,
          );
        } else {
          throw err;
        }
      }

      const tagged = (response.text ?? '')
        .replace(/^```[\w]*\n?/, '')
        .replace(/\n?```$/, '')
        .trim();

      if (!tagged) {
        res.status(500).json({ error: 'Could not auto-tag the script. Please try again.' });
        return;
      }

      res.json({ taggedText: tagged });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  async function synthesizeSegmentToWav(params: {
    segmentText: string;
    language: LanguageMode;
    voiceName: PrebuiltVoiceName;
    stylePrompt: string;
    paceHint?: 'slower' | 'normal' | 'faster';
    isDualSpeaker?: boolean;
    secondVoiceName?: PrebuiltVoiceName;
    secondStylePrompt?: string;
    preferredModel?: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts';
  }): Promise<Buffer> {
    const aiBeta = getAiClient('v1beta');
    const effectiveStyle = buildEffectiveStylePrompt(
      params.stylePrompt,
      params.language,
      params.paceHint,
    );

    if (params.isDualSpeaker) {
      const secondVoice: PrebuiltVoiceName =
        params.secondVoiceName && VALID_VOICES.has(params.secondVoiceName)
          ? params.secondVoiceName
          : 'Kore';
      const secondStyle = buildEffectiveStylePrompt(
        (params.secondStylePrompt ?? '').trim() ||
          'Curious, articulate co-host with clear Hindi and English diction.',
        params.language,
        params.paceHint,
      );

      const { speaker1, speaker2, parts } = parseDualSpeakerLines(
        params.segmentText,
        effectiveStyle,
        secondStyle,
      );

      const dualConfig = {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {
                speaker: speaker1,
                voiceConfig: { prebuiltVoiceConfig: { voiceName: params.voiceName } },
              },
              {
                speaker: speaker2,
                voiceConfig: { prebuiltVoiceConfig: { voiceName: secondVoice } },
              },
            ],
          },
        },
      };

      let response;
      try {
        response = await withRetry(() =>
          aiBeta.models.generateContent({
            model: 'gemini-3.8-flash-tts',
            contents: [{ role: 'user', parts }],
            config: dualConfig,
          }),
        );
      } catch (err) {
        const msg = extractReadableErrorMessage(err);
        if (/Unknown name "speechMetadata"/i.test(msg)) {
          try {
            const aiAlpha = getAiClient('v1alpha');
            response = await withRetry(() =>
              aiAlpha.models.generateContent({
                model: 'gemini-3.8-flash-tts',
                contents: [{ role: 'user', parts }],
                config: dualConfig,
              }),
            );
          } catch {
            const plainScript = parts.map((p) => p.text).join('\n');
            response = await withRetry(() =>
              aiBeta.models.generateContent({
                model: 'gemini-3.8-flash-tts',
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `Read the following dialogue naturally.\n${speaker1} style: ${effectiveStyle}\n${speaker2} style: ${secondStyle}\n\n${plainScript}`,
                      },
                    ],
                  },
                ],
                config: dualConfig,
              }),
            );
          }
        } else {
          throw err;
        }
      }

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('EMPTY_AUDIO_RESPONSE');
      }
      return Buffer.from(base64Audio, 'base64');
    }

    const singleConfig = {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: params.voiceName },
        },
      },
    };

    const parsedParts = parseTaggedSpeechParts(params.segmentText, effectiveStyle);
    const singleParts = parsedParts.map((part) => ({
      text: part.text,
      speechMetadata: {
        style: part.style,
      },
    }));

    const singleContents = [
      {
        role: 'user',
        parts: singleParts,
      },
    ];

    const primaryModel = params.preferredModel ?? 'gemini-3.8-flash-tts';
    const fallbackModel =
      primaryModel === 'gemini-3.8-flash-tts'
        ? 'gemini-3.8-flash-lite-tts'
        : 'gemini-3.8-flash-tts';

    const runSingleModel = async (modelName: string) => {
      try {
        return await withRetry(() =>
          aiBeta.models.generateContent({
            model: modelName,
            contents: singleContents,
            config: singleConfig,
          }),
        );
      } catch (err) {
        const msg = extractReadableErrorMessage(err);
        if (/Unknown name "speechMetadata"/i.test(msg)) {
          try {
            const aiAlpha = getAiClient('v1alpha');
            return await withRetry(() =>
              aiAlpha.models.generateContent({
                model: modelName,
                contents: singleContents,
                config: singleConfig,
              }),
            );
          } catch {
            const cleanFallbackText = stripExpressionTags(params.segmentText);
            return await withRetry(() =>
              aiBeta.models.generateContent({
                model: modelName,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `Say in this style (${effectiveStyle}):\n${cleanFallbackText}`,
                      },
                    ],
                  },
                ],
                config: singleConfig,
              }),
            );
          }
        }
        throw err;
      }
    };

    let response;
    try {
      response = await runSingleModel(primaryModel);
    } catch (primaryErr) {
      const primaryMsg = extractReadableErrorMessage(primaryErr);
      if (/RESOURCE_EXHAUSTED|429|quota|high demand|UNAVAILABLE|NOT_FOUND/i.test(primaryMsg)) {
        response = await runSingleModel(fallbackModel);
      } else {
        throw primaryErr;
      }
    }

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('EMPTY_AUDIO_RESPONSE');
    }
    return Buffer.from(base64Audio, 'base64');
  }

  // In-memory preview cache (up to 60 entries) so re-listening to any voice is instant
  const previewCache = new Map<string, Buffer>();
  const MAX_PREVIEW_CACHE = 60;

  app.post('/api/tts/preview', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        sampleText?: string;
        language?: LanguageMode;
        voiceName?: PrebuiltVoiceName;
        stylePrompt?: string;
        paceHint?: 'slower' | 'normal' | 'faster';
      };

      const sampleText = (body.sampleText ?? '').trim();
      if (!sampleText) {
        res.status(400).json({ error: 'Preview sample text cannot be empty.' });
        return;
      }
      if (sampleText.length > 420) {
        res.status(400).json({ error: 'Preview text is too long.' });
        return;
      }

      const language: LanguageMode =
        body.language === 'hindi' || body.language === 'english' || body.language === 'hinglish'
          ? body.language
          : 'hindi';
      const voiceName: PrebuiltVoiceName =
        body.voiceName && VALID_VOICES.has(body.voiceName) ? body.voiceName : 'Charon';
      const stylePrompt =
        (body.stylePrompt ?? '').trim() ||
        'Natural, clean, articulate studio narrator with clear Hindi and English pronunciation.';
      const paceHint =
        body.paceHint === 'slower' || body.paceHint === 'faster' ? body.paceHint : 'normal';

      const cacheKey = `${voiceName}|${language}|${paceHint}|${stylePrompt}|${sampleText}`;
      const cached = previewCache.get(cacheKey);
      if (cached) {
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Content-Length', String(cached.length));
        res.setHeader('X-Preview-Cache', 'HIT');
        res.send(cached);
        return;
      }

      const wavBuffer = await synthesizeSegmentToWav({
        segmentText: sampleText,
        language,
        voiceName,
        stylePrompt,
        paceHint,
        preferredModel: 'gemini-3.8-flash-lite-tts',
      });

      if (previewCache.size >= MAX_PREVIEW_CACHE) {
        const oldestKey = previewCache.keys().next().value;
        if (oldestKey) previewCache.delete(oldestKey);
      }
      previewCache.set(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('X-Preview-Cache', 'MISS');
      res.send(wavBuffer);
    } catch (err) {
      console.error('TTS preview error:', err);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/tts/generate-chunk', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        segmentText?: string;
        language?: LanguageMode;
        voiceName?: PrebuiltVoiceName;
        stylePrompt?: string;
        paceHint?: 'slower' | 'normal' | 'faster';
        isDualSpeaker?: boolean;
        secondVoiceName?: PrebuiltVoiceName;
        secondStylePrompt?: string;
      };

      const segmentText = (body.segmentText ?? '').trim();
      if (!segmentText) {
        res.status(400).json({ error: 'Segment text cannot be empty.' });
        return;
      }
      if (segmentText.length > 2600) {
        res.status(400).json({ error: 'Segment exceeds maximum chunk size.' });
        return;
      }

      const language: LanguageMode =
        body.language === 'hindi' || body.language === 'english' || body.language === 'hinglish'
          ? body.language
          : 'hinglish';
      const voiceName: PrebuiltVoiceName =
        body.voiceName && VALID_VOICES.has(body.voiceName) ? body.voiceName : 'Charon';
      const stylePrompt =
        (body.stylePrompt ?? '').trim() ||
        'Deep, resonant, engaging storyteller narrator with clear Hindi and English pronunciation.';

      const wavBuffer = await synthesizeSegmentToWav({
        segmentText,
        language,
        voiceName,
        stylePrompt,
        paceHint: body.paceHint,
        isDualSpeaker: body.isDualSpeaker,
        secondVoiceName: body.secondVoiceName,
        secondStylePrompt: body.secondStylePrompt,
      });

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'EMPTY_AUDIO_RESPONSE') {
        res.status(502).json({
          error: 'Gemini TTS returned an empty audio response. Please check your script and try again.',
        });
        return;
      }
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tts/generate', async (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<GenerateSpeechRequest>;
      const rawText = (body.text ?? '').trim();
      if (!rawText) {
        res.status(400).json({ error: 'Please enter a script before generating audio.' });
        return;
      }
      if (rawText.length > 10000) {
        res.status(400).json({ error: 'Script exceeds the 10,000-character studio limit.' });
        return;
      }

      const language: LanguageMode =
        body.language === 'hindi' || body.language === 'english' || body.language === 'hinglish'
          ? body.language
          : 'hinglish';
      const numberMode =
        body.numberMode === 'digits' || body.numberMode === 'original' || body.numberMode === 'spoken'
          ? body.numberMode
          : 'spoken';
      const voiceName: PrebuiltVoiceName =
        body.voiceName && VALID_VOICES.has(body.voiceName) ? body.voiceName : 'Charon';
      const baseStyle =
        (body.stylePrompt ?? '').trim() ||
        'Deep, resonant, engaging storyteller narrator with clear Hindi and English pronunciation.';

      const norm = normalizeNumbersForSpeech(rawText, language, numberMode);
      const preparedScript =
        body.customNormalizedText && body.customNormalizedText.trim().length > 0
          ? body.customNormalizedText.trim()
          : norm.normalizedText;

      const chunks = body.isDualSpeaker
        ? [preparedScript]
        : splitScriptIntoChunks(preparedScript, 600);
      const wavBuffers: Buffer[] = [];

      for (const chunk of chunks) {
        const buf = await synthesizeSegmentToWav({
          segmentText: chunk,
          language,
          voiceName,
          stylePrompt: baseStyle,
          paceHint: body.paceHint,
          isDualSpeaker: body.isDualSpeaker,
          secondVoiceName: body.secondVoiceName,
          secondStylePrompt: body.secondStylePrompt,
        });
        wavBuffers.push(buf);
      }

      const finalWavBuffer = concatenateWavBuffers(wavBuffers);
      const durationSeconds = estimateWavDurationSeconds(finalWavBuffer);

      res.json({
        audioBase64: finalWavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        preparedScript,
        mappings: norm.mappings,
        durationSeconds,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'EMPTY_AUDIO_RESPONSE') {
        res.status(502).json({
          error: 'Gemini TTS returned an empty audio response. Please check your script and try again.',
        });
        return;
      }
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Dev Vite middleware or production static build serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const publicDir = path.resolve(__dirname, 'public');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    if (fs.existsSync(publicDir)) {
      app.use(express.static(publicDir));
    }
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KathaVoice Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
