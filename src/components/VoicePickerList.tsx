import { Check, Loader2, Play, Square } from 'lucide-react';
import {
  VOICE_TIMBRES,
  type PrebuiltVoiceName,
  type VoiceTimbreOption,
} from '../../shared/ttsConfig';

interface VoicePickerListProps {
  selectedVoice: PrebuiltVoiceName;
  onSelectVoice: (voice: PrebuiltVoiceName) => void;
  previewingKey: string | null;
  loadingPreviewKey: string | null;
  keyPrefix: string;
  onPreviewVoice: (voice: VoiceTimbreOption, previewKey: string) => void;
}

export function VoicePickerList({
  selectedVoice,
  onSelectVoice,
  previewingKey,
  loadingPreviewKey,
  keyPrefix,
  onPreviewVoice,
}: VoicePickerListProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Select narrator voice"
      className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden bg-white"
    >
      {VOICE_TIMBRES.map((voice) => {
        const isSelected = voice.id === selectedVoice;
        const previewKey = `${keyPrefix}-${voice.id}`;
        const isPlaying = previewingKey === previewKey;
        const isLoading = loadingPreviewKey === previewKey;

        return (
          <div
            key={voice.id}
            className={`flex items-center justify-between gap-3 px-3 py-2.5 transition-colors ${
              isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50/80'
            }`}
          >
            <button
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectVoice(voice.id)}
              className="flex-1 min-w-0 flex items-start gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 rounded-md"
            >
              <span
                className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-blue-950' : 'text-slate-900'
                    }`}
                  >
                    {voice.label}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">{voice.gender}</span>
                </span>
                <span className="block text-[11px] text-slate-500 leading-snug truncate mt-0.5">
                  {voice.character}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPreviewVoice(voice, previewKey);
              }}
              aria-label={isPlaying ? `Stop ${voice.label} preview` : `Listen to ${voice.label}`}
              title={isPlaying ? 'Stop preview' : `Preview ${voice.label}`}
              className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                isPlaying
                  ? 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-800 hover:bg-blue-50/50'
              }`}
            >
              {isLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : isPlaying ? (
                <Square className="w-3 h-3 fill-current" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
              <span>{isLoading ? 'Loading' : isPlaying ? 'Stop' : 'Listen'}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
