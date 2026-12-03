import { useState } from 'react';
import { ArrowUpRight, Headphones, PlayCircle } from 'lucide-react';
import {
  HORROR_REFERENCE_AUDIO_URL,
  REFERENCE_VIDEO_TRANSCRIPT,
} from '../../shared/ttsConfig';

interface ReferenceVideoPanelProps {
  onLoadReferenceScript: () => void;
  onLoadHorrorSample: () => void;
}

export function ReferenceVideoPanel({
  onLoadReferenceScript,
  onLoadHorrorSample,
}: ReferenceVideoPanelProps) {
  const [activeTab, setActiveTab] = useState<'horror' | 'video'>('horror');

  return (
    <section
      id="reference"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Reference Voice Profiles
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Listen to your reference recordings and load their matching studio preset and script
            with one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="tablist"
            aria-label="Reference voice samples"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'horror'}
              onClick={() => setActiveTab('horror')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'horror'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Horror Voice Clip
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'video'}
              onClick={() => setActiveTab('video')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'video'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Video Storyteller Clip
            </button>
          </div>

          {activeTab === 'horror' ? (
            <button
              type="button"
              onClick={onLoadHorrorSample}
              className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Headphones className="w-4 h-4" />
              <span>Load Horror Voice &amp; Tagged Script</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onLoadReferenceScript}
              className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Load Video Script &amp; Match Voice</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {activeTab === 'horror' ? (
        <div className="pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between bg-slate-950 text-slate-100 rounded-lg p-5 border border-slate-800">
            <div>
              <div className="text-xs text-slate-400">
                Reference Audio · Hindi Horror Narration
              </div>
              <h3 className="text-base font-bold text-white mt-1">
                Horror Voice — Haveli Reference
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Close-mic resonant Indian male narration opening with whispered suspense, breathy
                sighs, sudden gasps, and chilling reveals.
              </p>
            </div>

            <div className="mt-5">
              <audio
                src={HORROR_REFERENCE_AUDIO_URL}
                controls
                preload="metadata"
                className="w-full"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="font-medium text-slate-700">Expression Tag Engine</span>
                <span aria-hidden="true">·</span>
                <span>Automatic Emotion Cue Acting</span>
                <span aria-hidden="true">·</span>
                <span>Devanagari &amp; Hinglish</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4">
                Every inline bracket tag such as{' '}
                <span className="font-mono text-xs text-slate-900">[whispers]</span>,{' '}
                <span className="font-mono text-xs text-slate-900">[gasps]</span>,{' '}
                <span className="font-mono text-xs text-slate-900">[voice trembling]</span>,{' '}
                <span className="font-mono text-xs text-slate-900">[eerie]</span>,{' '}
                <span className="font-mono text-xs text-slate-900">[menacingly]</span>, and{' '}
                <span className="font-mono text-xs text-slate-900">[long pause]</span> dynamically
                switches vocal delivery and breaths without speaking the tag text aloud.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs font-semibold text-slate-900">Auto-Tag Any Story</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Paste plain Hindi or English text and click{' '}
                  <span className="font-medium">Auto-Tag Emotions</span> to insert cinematic horror
                  tags automatically.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900">Real Breath &amp; Gasps</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Tags like <span className="font-mono">[gasps]</span>,{' '}
                  <span className="font-mono">[sighs]</span>, and{' '}
                  <span className="font-mono">[breathless]</span> trigger authentic vocal breaths.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900">Dramatic Pauses</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  <span className="font-mono">[long pause]</span> preserves a genuine 1.15s beat
                  right before the climax while trimming dead air elsewhere.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-4 flex items-center justify-center bg-slate-950 rounded-lg overflow-hidden border border-slate-200">
            <video
              src="/assets/aistudio/131221_704ea0e8.mp4"
              controls
              preload="metadata"
              className="w-full max-h-[380px] object-contain"
            />
          </div>

          <div className="lg:col-span-8 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="font-medium text-slate-700">Source Transcript</span>
                <span aria-hidden="true">·</span>
                <span>Hinglish Storytelling</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">8 numeric cues</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4">
                {REFERENCE_VIDEO_TRANSCRIPT}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs font-semibold text-slate-900">Voice Tone Match</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Deep, warm baritone (<span className="font-mono">Charon</span>) tuned for measured
                  suspense pauses and conversational hooks.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900">Hindi &amp; English Mix</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Switches smoothly between Devanagari, Romanized Hinglish, and English words without
                  choppy accent shifts.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900">Number Accuracy</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Digits like <span className="font-mono">2</span>,{' '}
                  <span className="font-mono">1</span>, and <span className="font-mono">45</span>{' '}
                  convert to <span className="font-medium">दो</span>,{' '}
                  <span className="font-medium">एक</span>, and{' '}
                  <span className="font-medium">पैंतालीस</span> in Hinglish mode.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
