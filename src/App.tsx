import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Mic,
  Play,
  Sparkles,
  Square,
  Tag,
  Trash2,
  Users,
  Volume2,
  Wand2,
  Wind,
} from 'lucide-react';
import { normalizeNumbersForSpeech } from '../shared/numberNormalizer';
import {
  extractExpressionTags,
  QUICK_EXPRESSION_TAGS,
  splitTaggedScriptIntoSteps,
} from '../shared/tagParser';
import {
  getVoiceTimbrePreviewText,
  HORROR_TAGGED_SAMPLE_SCRIPT,
  REFERENCE_VIDEO_TRANSCRIPT,
  SAMPLE_SCRIPTS,
  VOICE_STYLE_PRESETS,
  VOICE_TIMBRES,
  type LanguageMode,
  type NumberMode,
  type PrebuiltVoiceName,
  type VoiceStylePreset,
  type VoiceTimbreOption,
} from '../shared/ttsConfig';
import { HistoryTable, type HistoryItem } from './components/HistoryTable';
import { ReferenceVideoPanel } from './components/ReferenceVideoPanel';
import { VoicePickerList } from './components/VoicePickerList';
import { WaveformPlayer } from './components/WaveformPlayer';
import {
  splitDialogueForClientChunks,
  stitchAudioTimeline,
  type AudioStitchItem,
} from './utils/wavStitcher';

function triggerWavDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export default function App() {
  const defaultPreset = VOICE_STYLE_PRESETS[0];

  const [scriptText, setScriptText] = useState<string>(HORROR_TAGGED_SAMPLE_SCRIPT);
  const [language, setLanguage] = useState<LanguageMode>(defaultPreset.defaultLanguage);
  const [numberMode, setNumberMode] = useState<NumberMode>('spoken');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [voiceName, setVoiceName] = useState<PrebuiltVoiceName>(defaultPreset.recommendedVoice);
  const [stylePrompt, setStylePrompt] = useState<string>(defaultPreset.stylePrompt);
  const [paceHint, setPaceHint] = useState<'slower' | 'normal' | 'faster'>('normal');

  const [isDualSpeaker, setIsDualSpeaker] = useState<boolean>(false);
  const [secondVoiceName, setSecondVoiceName] = useState<PrebuiltVoiceName>('Kore');
  const [secondStylePrompt, setSecondStylePrompt] = useState<string>(
    'Curious, articulate co-host with clear Hindi and English diction.',
  );

  const [showPreparedPreview, setShowPreparedPreview] = useState<boolean>(false);
  const [customPreparedText, setCustomPreparedText] = useState<string | null>(null);
  const [tightenGaps, setTightenGaps] = useState<boolean>(true);
  const [autoTagOnGenerate, setAutoTagOnGenerate] = useState<boolean>(true);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPolishing, setIsPolishing] = useState<boolean>(false);
  const [isAutoTagging, setIsAutoTagging] = useState<boolean>(false);
  const [autoTagStage, setAutoTagStage] = useState<string>('');
  const [justTaggedFlash, setJustTaggedFlash] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const [previewingKey, setPreviewingKey] = useState<string | null>(null);
  const [loadingPreviewKey, setLoadingPreviewKey] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewErrorScope, setPreviewErrorScope] = useState<'preset' | 'timbre' | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const historyUrlsRef = useRef<Set<string>>(new Set());
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Map<string, string>>(new Map());
  const previewRequestIdRef = useRef<number>(0);

  // Clean up object URLs and preview audio on unmount
  useEffect(() => {
    const urls = historyUrlsRef.current;
    const previewCache = previewCacheRef.current;
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
      for (const u of previewCache.values()) {
        URL.revokeObjectURL(u);
      }
      previewCache.clear();
    };
  }, []);

  const stopActivePreview = () => {
    previewRequestIdRef.current += 1;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPreviewingKey(null);
    setLoadingPreviewKey(null);
  };

  const playVoicePreview = async (options: {
    previewKey: string;
    voiceName: PrebuiltVoiceName;
    language: LanguageMode;
    stylePrompt: string;
    sampleText: string;
    paceHint?: 'slower' | 'normal' | 'faster';
  }) => {
    // Clicking the currently playing or loading button stops it
    if (previewingKey === options.previewKey || loadingPreviewKey === options.previewKey) {
      stopActivePreview();
      return;
    }

    stopActivePreview();
    setPreviewError(null);
    setPreviewErrorScope(null);

    const scope: 'preset' | 'timbre' = options.previewKey.startsWith('preset-')
      ? 'preset'
      : 'timbre';
    const requestId = previewRequestIdRef.current;
    const pace = options.paceHint ?? 'normal';
    const cacheKey = `${options.voiceName}|${options.language}|${pace}|${options.stylePrompt.trim()}|${options.sampleText.trim()}`;

    try {
      let audioUrl = previewCacheRef.current.get(cacheKey);
      if (!audioUrl) {
        setLoadingPreviewKey(options.previewKey);
        const res = await fetch('/api/tts/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            voiceName: options.voiceName,
            language: options.language,
            stylePrompt: options.stylePrompt,
            sampleText: options.sampleText,
            paceHint: pace,
          }),
        });

        if (!res.ok) {
          let errMsg = `Preview failed (${res.status})`;
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson.error) errMsg = errJson.error;
          } catch {
            // Non-JSON response
          }
          throw new Error(errMsg);
        }

        const buf = await res.arrayBuffer();
        const blob = new Blob([buf], { type: 'audio/wav' });
        audioUrl = URL.createObjectURL(blob);
        previewCacheRef.current.set(cacheKey, audioUrl);
      }

      if (previewRequestIdRef.current !== requestId) {
        return;
      }

      setLoadingPreviewKey(null);
      const audio = new Audio(audioUrl);
      previewAudioRef.current = audio;
      setPreviewingKey(options.previewKey);

      audio.onended = () => {
        if (previewRequestIdRef.current === requestId) {
          setPreviewingKey(null);
          previewAudioRef.current = null;
        }
      };
      audio.onerror = () => {
        if (previewRequestIdRef.current === requestId) {
          setPreviewingKey(null);
          previewAudioRef.current = null;
          setPreviewError('Could not play voice preview audio.');
          setPreviewErrorScope(scope);
        }
      };

      await audio.play();
    } catch (err) {
      if (previewRequestIdRef.current === requestId) {
        setLoadingPreviewKey(null);
        setPreviewingKey(null);
        setPreviewError(
          err instanceof Error ? err.message : 'Unable to preview this voice right now.',
        );
        setPreviewErrorScope(scope);
      }
    }
  };

  const handlePreviewPreset = (preset: VoiceStylePreset) => {
    void playVoicePreview({
      previewKey: `preset-${preset.id}`,
      voiceName: preset.recommendedVoice,
      language: preset.defaultLanguage,
      stylePrompt: preset.stylePrompt,
      sampleText: preset.previewSample,
      paceHint: 'normal',
    });
  };

  const handlePreviewTimbre = (voice: VoiceTimbreOption, previewKey: string) => {
    const sampleText = getVoiceTimbrePreviewText(voice, language);
    void playVoicePreview({
      previewKey,
      voiceName: voice.id,
      language,
      stylePrompt,
      sampleText,
      paceHint: paceHint,
    });
  };

  const handlePreviewCurrentStyle = () => {
    const activeVoice = VOICE_TIMBRES.find((v) => v.id === voiceName) ?? VOICE_TIMBRES[0];
    const activePreset = VOICE_STYLE_PRESETS.find((p) => p.id === selectedPresetId);
    const sampleText =
      activePreset && activePreset.defaultLanguage === language
        ? activePreset.previewSample
        : getVoiceTimbrePreviewText(activeVoice, language);

    void playVoicePreview({
      previewKey: 'current-style-preview',
      voiceName,
      language,
      stylePrompt,
      sampleText,
      paceHint,
    });
  };

  const handlePreviewSecondSpeaker = () => {
    const voice = VOICE_TIMBRES.find((v) => v.id === secondVoiceName) ?? VOICE_TIMBRES[3];
    void playVoicePreview({
      previewKey: `speaker2-${voice.id}`,
      voiceName: voice.id,
      language,
      stylePrompt: secondStylePrompt,
      sampleText: getVoiceTimbrePreviewText(voice, language),
      paceHint,
    });
  };

  const normalization = useMemo(
    () => normalizeNumbersForSpeech(scriptText, language, numberMode),
    [scriptText, language, numberMode],
  );

  const detectedTags = useMemo(
    () => extractExpressionTags(customPreparedText ?? scriptText),
    [customPreparedText, scriptText],
  );

  const activeTake = useMemo(
    () => history.find((item) => item.id === activeTakeId) ?? null,
    [history, activeTakeId],
  );

  const handleSelectPreset = (presetId: string) => {
    const preset = VOICE_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setVoiceName(preset.recommendedVoice);
    setStylePrompt(preset.stylePrompt);
    setLanguage(preset.defaultLanguage);
    setCustomPreparedText(null);
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_SCRIPTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setScriptText(sample.text);
    setLanguage(sample.language);
    setIsDualSpeaker(Boolean(sample.isDualSpeaker));
    setCustomPreparedText(null);
    setErrorMessage(null);
    const preset = VOICE_STYLE_PRESETS.find((p) => p.id === sample.presetId);
    if (preset) {
      setSelectedPresetId(preset.id);
      setVoiceName(preset.recommendedVoice);
      setStylePrompt(preset.stylePrompt);
    }
  };

  const handleLoadReferenceScript = () => {
    handleSelectPreset('video-narrator');
    setIsDualSpeaker(false);
    setNumberMode('spoken');
    setPaceHint('normal');
    setScriptText(REFERENCE_VIDEO_TRANSCRIPT);
    setCustomPreparedText(null);
    setErrorMessage(null);
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLoadHorrorSample = () => {
    handleSelectPreset('horror-voice');
    setIsDualSpeaker(false);
    setNumberMode('spoken');
    setPaceHint('normal');
    setScriptText(HORROR_TAGGED_SAMPLE_SCRIPT);
    setCustomPreparedText(null);
    setErrorMessage(null);
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInsertTagAtCursor = (tagText: string) => {
    const el = textareaRef.current;
    if (!el) {
      setScriptText((prev) => `${prev.trim()} ${tagText} `);
      setCustomPreparedText(null);
      return;
    }
    const start = el.selectionStart ?? scriptText.length;
    const end = el.selectionEnd ?? scriptText.length;
    const before = scriptText.slice(0, start);
    const after = scriptText.slice(end);
    const spacerBefore = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const spacerAfter = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
    const updated = `${before}${spacerBefore}${tagText}${spacerAfter}${after}`;
    setScriptText(updated);
    setCustomPreparedText(null);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + spacerBefore.length + tagText.length + spacerAfter.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleInsertBreath = () => {
    handleInsertTagAtCursor('<breath>');
  };

  const requestAutoTag = async (sourceText: string): Promise<string> => {
    const res = await fetch('/api/tts/auto-tag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: sourceText,
        language,
        presetId: selectedPresetId,
      }),
    });
    const data = (await res.json()) as { taggedText?: string; error?: string };
    if (!res.ok || !data.taggedText) {
      throw new Error(data.error || 'Could not auto-tag script.');
    }
    return data.taggedText;
  };

  const handleAutoTagScript = async () => {
    if (!scriptText.trim() || isAutoTagging || isPolishing || isGenerating) return;
    setIsAutoTagging(true);
    setJustTaggedFlash(false);
    setErrorMessage(null);
    setAutoTagStage('Reading script & detecting dialogue beats...');
    setStatusNotice('Analyzing your script for emotions and pauses...');

    const startMs = Date.now();
    const stageTimer1 = window.setTimeout(() => {
      setAutoTagStage('Analyzing tone shifts, suspense & dramatic cues...');
    }, 850);
    const stageTimer2 = window.setTimeout(() => {
      setAutoTagStage('Placing [expression] tags into your script...');
    }, 1900);

    try {
      const tagged = await requestAutoTag(scriptText);
      const elapsed = Date.now() - startMs;
      const minAnalysisMs = 1500;
      if (elapsed < minAnalysisMs) {
        setAutoTagStage('Placing [expression] tags into your script...');
        await new Promise((resolve) => setTimeout(resolve, minAnalysisMs - elapsed));
      }

      const extracted = extractExpressionTags(tagged);
      setScriptText(tagged);
      setCustomPreparedText(null);
      setJustTaggedFlash(true);
      window.setTimeout(() => setJustTaggedFlash(false), 1800);

      const previewTags = extracted.uniqueTags
        .slice(0, 5)
        .map((t) => `[${t}]`)
        .join(', ');
      setStatusNotice(
        extracted.totalCount > 0
          ? `Script analyzed — inserted ${extracted.totalCount} expression tags (${previewTags}${
              extracted.uniqueTags.length > 5 ? '...' : ''
            }).`
          : 'Script analyzed — no additional tags were needed.',
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to auto-tag script.');
      setStatusNotice(null);
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setIsAutoTagging(false);
      setAutoTagStage('');
    }
  };

  const handlePolishScript = async () => {
    if (!scriptText.trim() || isPolishing || isAutoTagging || isGenerating) return;
    setIsPolishing(true);
    setErrorMessage(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/tts/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: scriptText, language }),
      });
      const data = (await res.json()) as { polishedText?: string; error?: string };
      if (!res.ok || !data.polishedText) {
        throw new Error(data.error || 'Could not polish script.');
      }
      setScriptText(data.polishedText);
      setCustomPreparedText(null);
      setStatusNotice('Script formatted with natural pauses and spoken numbers.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to polish script.');
    } finally {
      setIsPolishing(false);
    }
  };

  const handleGenerate = async () => {
    if (!scriptText.trim()) {
      setErrorMessage('Please enter Hindi, Hinglish, or English text to convert into speech.');
      textareaRef.current?.focus();
      return;
    }
    if (isGenerating || isAutoTagging) return;

    stopActivePreview();
    setIsGenerating(true);
    setErrorMessage(null);
    setStatusNotice(null);

    try {
      let workingScript = scriptText;
      let activeCustomPrepared = customPreparedText;

      // Automatically insert expression tags when enabled and the script has no tags yet
      if (
        autoTagOnGenerate &&
        !isDualSpeaker &&
        !activeCustomPrepared &&
        extractExpressionTags(workingScript).totalCount === 0
      ) {
        setStatusNotice('Auto-tagging emotions in your script...');
        try {
          const tagged = await requestAutoTag(workingScript);
          workingScript = tagged;
          setScriptText(tagged);
        } catch {
          // Proceed with original script if auto-tag fails transiently
        }
      }

      const normForRun = normalizeNumbersForSpeech(workingScript, language, numberMode);
      const preparedScript =
        activeCustomPrepared && activeCustomPrepared.trim().length > 0
          ? activeCustomPrepared.trim()
          : normForRun.normalizedText;

      const fetchChunk = async (segmentText: string): Promise<ArrayBuffer> => {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await fetch('/api/tts/generate-chunk', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                segmentText,
                language,
                voiceName,
                stylePrompt,
                paceHint,
                isDualSpeaker,
                secondVoiceName,
                secondStylePrompt,
              }),
            });

            if (!res.ok) {
              let errText = `Server error (${res.status})`;
              try {
                const errJson = (await res.json()) as { error?: string };
                if (errJson.error) errText = errJson.error;
              } catch {
                // Non-JSON error response
              }
              throw new Error(errText);
            }

            return await res.arrayBuffer();
          } catch (err) {
            const isNetworkErr =
              err instanceof TypeError ||
              (err instanceof Error && /failed to fetch|network/i.test(err.message));
            if (isNetworkErr && attempt === 0) {
              await new Promise((r) => setTimeout(r, 600));
              continue;
            }
            if (isNetworkErr) {
              throw new Error(
                'Connection interrupted while generating audio. Please try again or shorten the segment.',
              );
            }
            throw err;
          }
        }
        throw new Error('Voiceover generation failed.');
      };

      const timelineItems: AudioStitchItem[] = [];

      if (isDualSpeaker) {
        const segments = splitDialogueForClientChunks(preparedScript, 850);
        if (segments.length === 0) throw new Error('Please enter dialogue to synthesize.');
        for (let i = 0; i < segments.length; i++) {
          if (segments.length > 1) {
            setStatusNotice(`Synthesizing dialogue segment ${i + 1} of ${segments.length}...`);
          }
          const buf = await fetchChunk(segments[i]);
          timelineItems.push({ type: 'wav', buffer: buf });
        }
      } else {
        const steps = splitTaggedScriptIntoSteps(preparedScript, 1400);
        const totalSpeechSteps = steps.filter((s) => s.type === 'speech').length;
        if (totalSpeechSteps === 0) throw new Error('Please enter text to synthesize.');

        let completedSpeech = 0;
        for (const step of steps) {
          if (step.type === 'pause') {
            timelineItems.push({ type: 'pause', durationMs: step.durationMs });
          } else {
            completedSpeech++;
            if (totalSpeechSteps > 1) {
              setStatusNotice(
                `Synthesizing expressive segment ${completedSpeech} of ${totalSpeechSteps}...`,
              );
            } else {
              setStatusNotice('Synthesizing expressive voiceover...');
            }
            const buf = await fetchChunk(step.text);
            timelineItems.push({ type: 'wav', buffer: buf });
          }
        }
      }

      const { blob, durationSeconds } = stitchAudioTimeline(timelineItems, { tightenGaps });
      const audioUrl = URL.createObjectURL(blob);
      historyUrlsRef.current.add(audioUrl);

      const tagCount = extractExpressionTags(preparedScript).totalCount;
      const preset = VOICE_STYLE_PRESETS.find((p) => p.id === selectedPresetId);
      const take: HistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        originalText: workingScript.trim(),
        preparedScript,
        language,
        voiceName,
        presetName: isDualSpeaker ? 'Dual Dialogue' : preset?.name ?? 'Custom',
        durationSeconds,
        mappings: normForRun.mappings,
        audioUrl,
      };

      setHistory((prev) => [take, ...prev]);
      setActiveTakeId(take.id);
      setStatusNotice(
        `Voiceover ready (${durationSeconds.toFixed(1)}s · ${tagCount} ${
          tagCount === 1 ? 'expression tag' : 'expression tags'
        } · ${normForRun.mappings.length} ${
          normForRun.mappings.length === 1 ? 'number' : 'numbers'
        }).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate speech right now.',
      );
      setStatusNotice(null);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadTake = (take: HistoryItem) => {
    const stamp = take.id.split('-')[0];
    triggerWavDownload(take.audioUrl, `kathavoice-${take.language}-${stamp}.wav`);
  };

  const handleDeleteTake = (id: string) => {
    setHistory((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) {
        URL.revokeObjectURL(target.audioUrl);
        historyUrlsRef.current.delete(target.audioUrl);
      }
      const next = prev.filter((t) => t.id !== id);
      if (activeTakeId === id) {
        setActiveTakeId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const effectiveSpokenPreview = customPreparedText ?? normalization.normalizedText;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-slate-900">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#studio"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            KathaVoice Studio
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#studio"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Studio
            </a>
            <a
              href="#number-engine"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Number Engine
            </a>
            <a
              href="#reference"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Reference Clip
            </a>
            <a
              href="#history"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Take History
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
              <span>{isGenerating ? 'Generating...' : 'Generate Voiceover'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-6 lg:py-8 flex flex-col lg:flex-row gap-8">
        {/* Left Studio Rail: Voice Presets & Quick Sample Scripts */}
        <aside className="w-full lg:w-[272px] shrink-0 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between gap-2 px-2 pb-2.5 border-b border-slate-100">
              <h2 className="text-xs font-semibold text-slate-500 tracking-wide">
                Voice Presets
              </h2>
              <span className="text-[11px] text-slate-400">Listen &amp; choose</span>
            </div>
            {previewError && previewErrorScope === 'preset' && (
              <div
                role="alert"
                className="mt-2 px-2.5 py-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-[11px] flex items-start gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-600 mt-0.5" />
                <span>{previewError}</span>
              </div>
            )}
            <div className="mt-2 space-y-1.5">
              {VOICE_STYLE_PRESETS.map((preset) => {
                const selected = preset.id === selectedPresetId;
                const previewKey = `preset-${preset.id}`;
                const isPlaying = previewingKey === previewKey;
                const isLoading = loadingPreviewKey === previewKey;

                return (
                  <div
                    key={preset.id}
                    className={`rounded-lg border transition-colors ${
                      selected
                        ? 'bg-blue-50 text-blue-950 border-blue-200'
                        : 'text-slate-700 hover:bg-slate-50 border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-2 px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className="flex-1 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-md"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{preset.name}</span>
                          <span className="text-[11px] font-mono text-slate-500 shrink-0">
                            {preset.recommendedVoice}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-snug">
                          {preset.description}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePreviewPreset(preset);
                        }}
                        aria-label={
                          isPlaying
                            ? `Stop ${preset.name} preview`
                            : `Listen to ${preset.name} voice preview`
                        }
                        title={isPlaying ? 'Stop preview' : `Preview ${preset.name}`}
                        className={`mt-0.5 w-7 h-7 rounded-md border flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                          isPlaying
                            ? 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50/60'
                        }`}
                      >
                        {isLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isPlaying ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h2 className="text-xs font-semibold text-slate-500 tracking-wide px-2 pb-2.5 border-b border-slate-100">
              Sample Scripts with Numbers
            </h2>
            <div className="mt-2 space-y-1.5">
              {SAMPLE_SCRIPTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample.id)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                >
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {sample.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {sample.language === 'hinglish'
                      ? 'Hinglish Mix'
                      : sample.language === 'hindi'
                        ? 'Hindi Devanagari'
                        : 'English'}
                    {sample.isDualSpeaker ? ' · Dual Speaker' : ''}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Studio Workspace */}
        <main id="studio" className="flex-1 min-w-0 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Hindi &amp; English Storyteller Voiceover
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5">
                <span>Video-Matched Baritone Narration</span>
                <span aria-hidden="true">·</span>
                <span>Automatic Hindi &amp; English Number Conversion</span>
                <span aria-hidden="true">·</span>
                <span>24 kHz Studio WAV</span>
              </div>
            </div>
          </div>

          {/* Script Composer */}
          <section
            aria-label="Script Composer"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            {/* Composer Controls Header */}
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
              <div className="flex flex-wrap items-center gap-3">
                {/* Language Mode Segmented Control */}
                <div
                  role="group"
                  aria-label="Language mode"
                  className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg"
                >
                  {(
                    [
                      { id: 'hinglish', label: 'Hinglish Mix' },
                      { id: 'hindi', label: 'Hindi (हिन्दी)' },
                      { id: 'english', label: 'English' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setLanguage(item.id);
                        setCustomPreparedText(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        language === item.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Speaker Count Toggle */}
                <button
                  type="button"
                  onClick={() => setIsDualSpeaker((d) => !d)}
                  className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isDualSpeaker
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{isDualSpeaker ? 'Dual Dialogue' : 'Single Narrator'}</span>
                </button>

                {/* Silence Gap Trimmer Toggle */}
                <button
                  type="button"
                  onClick={() => setTightenGaps((t) => !t)}
                  aria-pressed={tightenGaps}
                  title="Automatically trim silent gaps between sentences and stitched segments"
                  className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tightenGaps
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{tightenGaps ? 'Tighten Gaps: On' : 'Tighten Gaps: Off'}</span>
                </button>

                {/* Auto-Tag Toggle */}
                <button
                  type="button"
                  onClick={() => setAutoTagOnGenerate((a) => !a)}
                  aria-pressed={autoTagOnGenerate}
                  title="Automatically insert [whispers], [gasps], [somber], and other expression tags if your script has none"
                  className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    autoTagOnGenerate
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>{autoTagOnGenerate ? 'Auto-Tag: On' : 'Auto-Tag: Off'}</span>
                </button>
              </div>

              {/* Delivery Pace */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-slate-500">Pace</span>
                <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
                  {(['slower', 'normal', 'faster'] as const).map((pace) => (
                    <button
                      key={pace}
                      type="button"
                      onClick={() => setPaceHint(pace)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                        paceHint === pace
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {pace}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Main Textarea */}
            <div className="p-5">
              <div
                className={`relative rounded-lg transition-all ${
                  justTaggedFlash ? 'ring-2 ring-emerald-400/70 bg-emerald-50/20 p-2 -m-2' : ''
                }`}
              >
                <label htmlFor="voiceover-script" className="sr-only">
                  Voiceover Script
                </label>
                <textarea
                  id="voiceover-script"
                  ref={textareaRef}
                  value={scriptText}
                  readOnly={isAutoTagging}
                  onChange={(e) => {
                    setScriptText(e.target.value);
                    setCustomPreparedText(null);
                  }}
                  rows={8}
                  maxLength={10000}
                  placeholder={
                    isDualSpeaker
                      ? 'Rohan: Kya tumhe pata hai Raju ke paas sirf 2 rassiyan thin?\nMeera: Haan, aur use theek 45 minute naapne the!'
                      : 'Paste any Hindi, Hinglish, or English story here — click Auto-Tag Emotions to insert [whispers], [gasps], [somber], [long pause] automatically...'
                  }
                  className={`w-full resize-y min-h-[200px] text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent transition-opacity ${
                    isAutoTagging ? 'opacity-35 select-none' : 'opacity-100'
                  }`}
                />

                {isAutoTagging && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-lg bg-white/80 backdrop-blur-[2px] border border-blue-200 px-6 text-center"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center mb-3">
                      <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      Analyzing Script &amp; Adding Emotion Tags
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {autoTagStage || 'Detecting emotional cues and dramatic pauses...'}
                    </p>
                    <div className="w-48 h-1.5 bg-slate-200 rounded-sm overflow-hidden mt-3">
                      <div className="h-full w-2/3 bg-blue-700 animate-pulse rounded-sm" />
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Expression Tag Insertion Bar */}
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 mr-1">Insert Tag:</span>
                {QUICK_EXPRESSION_TAGS.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    disabled={isAutoTagging}
                    onClick={() => handleInsertTagAtCursor(item.label)}
                    className="px-2 py-1 text-[11px] font-mono rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-3 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {statusNotice && !errorMessage && (
                <div
                  role="status"
                  className={`mt-3 px-3.5 py-2.5 rounded-lg border text-xs flex items-center gap-2 ${
                    isGenerating || isAutoTagging || isPolishing
                      ? 'bg-blue-50 border-blue-200 text-blue-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  {isGenerating || isAutoTagging || isPolishing ? (
                    <Loader2 className="w-4 h-4 shrink-0 text-blue-700 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                  )}
                  <span>{statusNotice}</span>
                </div>
              )}
            </div>

            {/* Composer Action Footer */}
            <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/40">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoTagScript}
                  disabled={isAutoTagging || isPolishing || isGenerating || !scriptText.trim()}
                  className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  {isAutoTagging ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                  ) : (
                    <Tag className="w-3.5 h-3.5 text-blue-700" />
                  )}
                  <span>{isAutoTagging ? 'Analyzing Script...' : 'Auto-Tag Emotions'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleInsertBreath}
                  className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Wind className="w-3.5 h-3.5 text-slate-500" />
                  <span>Insert Breath</span>
                </button>

                <button
                  type="button"
                  onClick={handlePolishScript}
                  disabled={isPolishing || isAutoTagging || isGenerating || !scriptText.trim()}
                  className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  {isPolishing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5 text-blue-700" />
                  )}
                  <span>{isPolishing ? 'Polishing...' : 'Polish Script & Numbers'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setScriptText('');
                    setCustomPreparedText(null);
                    setErrorMessage(null);
                    setStatusNotice(null);
                  }}
                  disabled={!scriptText}
                  className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                  <span>{detectedTags.totalCount} tags</span>
                  <span aria-hidden="true">·</span>
                  <span>{scriptText.length} / 10000</span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating || isAutoTagging || !scriptText.trim()}
                  className="h-10 px-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{isGenerating ? 'Synthesizing...' : 'Generate Voiceover'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Waveform Audio Output */}
          <WaveformPlayer
            audioUrl={activeTake?.audioUrl ?? null}
            title={
              activeTake
                ? `${activeTake.voiceName} · ${activeTake.presetName}`
                : 'Studio Audio Output'
            }
            durationSeconds={activeTake?.durationSeconds ?? 0}
            isGenerating={isGenerating}
            onDownload={() => {
              if (activeTake) handleDownloadTake(activeTake);
            }}
          />

          {/* 2-Column Inspector: Voice Direction + Number Normalization Engine */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            {/* Voice Direction Panel */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Voice Timbre &amp; Delivery Direction
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Listen to any voice before generating and select it directly below.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handlePreviewCurrentStyle}
                    className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      previewingKey === 'current-style-preview'
                        ? 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                        : 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100'
                    }`}
                  >
                    {loadingPreviewKey === 'current-style-preview' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : previewingKey === 'current-style-preview' ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {loadingPreviewKey === 'current-style-preview'
                        ? 'Loading...'
                        : previewingKey === 'current-style-preview'
                          ? 'Stop Test'
                          : 'Test Voice'}
                    </span>
                  </button>
                </div>

                {previewError && previewErrorScope === 'timbre' && (
                  <div
                    role="alert"
                    className="mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-600" />
                    <span>{previewError}</span>
                  </div>
                )}

                <div className="mt-4 space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-slate-700">
                        {isDualSpeaker ? 'Speaker 1 Voice' : 'Narrator Voice'}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        Selected: {voiceName}
                      </span>
                    </div>
                    <VoicePickerList
                      selectedVoice={voiceName}
                      onSelectVoice={setVoiceName}
                      previewingKey={previewingKey}
                      loadingPreviewKey={loadingPreviewKey}
                      keyPrefix="timbre"
                      onPreviewVoice={handlePreviewTimbre}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="voice-style-prompt"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isDualSpeaker ? 'Speaker 1 Direction' : 'Voice Style Prompt'}
                    </label>
                    <textarea
                      id="voice-style-prompt"
                      value={stylePrompt}
                      onChange={(e) => setStylePrompt(e.target.value)}
                      rows={3}
                      className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs leading-relaxed text-slate-800 focus:outline-none focus:border-blue-700 focus:bg-white"
                    />
                  </div>

                  {isDualSpeaker && (
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor="second-voice"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Speaker 2 Voice
                          </label>
                          <button
                            type="button"
                            onClick={handlePreviewSecondSpeaker}
                            className={`h-7 px-2 inline-flex items-center gap-1 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              previewingKey === `speaker2-${secondVoiceName}`
                                ? 'bg-blue-700 border-blue-700 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-700'
                            }`}
                          >
                            {loadingPreviewKey === `speaker2-${secondVoiceName}` ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : previewingKey === `speaker2-${secondVoiceName}` ? (
                              <Square className="w-2.5 h-2.5 fill-current" />
                            ) : (
                              <Play className="w-2.5 h-2.5 fill-current" />
                            )}
                            <span>
                              {previewingKey === `speaker2-${secondVoiceName}` ? 'Stop' : 'Listen'}
                            </span>
                          </button>
                        </div>
                        <select
                          id="second-voice"
                          value={secondVoiceName}
                          onChange={(e) =>
                            setSecondVoiceName(e.target.value as PrebuiltVoiceName)
                          }
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-blue-700"
                        >
                          {VOICE_TIMBRES.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label} ({v.gender}) — {v.character}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="second-style-prompt"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Speaker 2 Direction
                        </label>
                        <input
                          id="second-style-prompt"
                          type="text"
                          value={secondStylePrompt}
                          onChange={(e) => setSecondStylePrompt(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50/50 text-xs text-slate-800 focus:outline-none focus:border-blue-700 focus:bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Smart Number Pronunciation Engine */}
            <section
              id="number-engine"
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Number Pronunciation Engine
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Converts digits, rupees, percentages, and times into clear spoken words.
                    </p>
                  </div>

                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    {normalization.mappings.length} detected
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Number pronunciation mode"
                  className="mt-4 inline-flex items-center p-1 bg-slate-100 rounded-lg"
                >
                  {(
                    [
                      { id: 'spoken', label: 'Spoken Words' },
                      { id: 'digits', label: 'Digit-by-Digit' },
                      { id: 'original', label: 'Keep Original' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        setNumberMode(mode.id);
                        setCustomPreparedText(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        numberMode === mode.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Detected Number Mappings */}
                <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden">
                  {normalization.mappings.length === 0 ? (
                    <div className="px-4 py-5 text-xs text-slate-500 text-center bg-slate-50/50">
                      {numberMode === 'original'
                        ? 'Original digits will be sent directly without conversion.'
                        : 'Add any numbers (e.g. 45, ₹5,000, 12.5%, 10:30 AM) to preview spoken output.'}
                    </div>
                  ) : (
                    <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                      {normalization.mappings.map((m, idx) => (
                        <div
                          key={`${m.original}-${idx}`}
                          className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs"
                        >
                          <span className="font-mono tabular-nums font-medium text-slate-700 shrink-0">
                            {m.original}
                          </span>
                          <span className="text-slate-900 font-medium text-right truncate">
                            {m.spoken}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPreparedPreview((s) => !s)}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline underline-offset-4"
                  >
                    {showPreparedPreview ? 'Hide Spoken Script Preview' : 'Inspect / Edit Spoken Script'}
                  </button>
                  {customPreparedText !== null && (
                    <button
                      type="button"
                      onClick={() => setCustomPreparedText(null)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Reset Auto-Normalized
                    </button>
                  )}
                </div>

                {showPreparedPreview && (
                  <textarea
                    aria-label="Prepared spoken script preview"
                    value={effectiveSpokenPreview}
                    onChange={(e) => setCustomPreparedText(e.target.value)}
                    rows={3}
                    className="mt-2.5 w-full p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs leading-relaxed text-slate-800 focus:outline-none focus:border-blue-700 focus:bg-white"
                  />
                )}
              </div>
            </section>
          </div>

          {/* Reference Clips & Side-by-Side Comparison */}
          <ReferenceVideoPanel
            onLoadReferenceScript={handleLoadReferenceScript}
            onLoadHorrorSample={handleLoadHorrorSample}
          />

          {/* Session Take History */}
          <HistoryTable
            items={history}
            activeId={activeTakeId}
            onSelect={(item) => setActiveTakeId(item.id)}
            onReloadScript={(item) => {
              setScriptText(item.originalText);
              setLanguage(item.language);
              setVoiceName(item.voiceName);
              setCustomPreparedText(null);
              document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
            }}
            onDownload={handleDownloadTake}
            onDelete={handleDeleteTake}
          />
        </main>
      </div>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>KathaVoice Studio · Bilingual Hindi &amp; English Voiceover</span>
          <span>24 kHz Linear PCM WAV Export</span>
        </div>
      </footer>
    </div>
  );
}
