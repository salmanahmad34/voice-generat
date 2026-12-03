import { Download, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { LanguageMode, NumberMapping, PrebuiltVoiceName } from '../../shared/ttsConfig';

export interface HistoryItem {
  id: string;
  createdAt: string;
  originalText: string;
  preparedScript: string;
  language: LanguageMode;
  voiceName: PrebuiltVoiceName;
  presetName: string;
  durationSeconds: number;
  mappings: NumberMapping[];
  audioUrl: string;
}

interface HistoryTableProps {
  items: HistoryItem[];
  activeId: string | null;
  onSelect: (item: HistoryItem) => void;
  onReloadScript: (item: HistoryItem) => void;
  onDownload: (item: HistoryItem) => void;
  onDelete: (id: string) => void;
}

const LANG_LABEL: Record<LanguageMode, string> = {
  hinglish: 'Hinglish',
  hindi: 'Hindi',
  english: 'English',
};

export function HistoryTable({
  items,
  activeId,
  onSelect,
  onReloadScript,
  onDownload,
  onDelete,
}: HistoryTableProps) {
  return (
    <section
      id="history"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Session Take History
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Replay, compare, or export any voiceover generated during this studio session.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {items.length} {items.length === 1 ? 'take' : 'takes'}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">No voiceovers generated yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Each take you generate appears here with its spoken number count, duration, and WAV download.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 tracking-wide">
                <th className="py-2.5 px-6">Script Snippet</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Voice Profile</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Numbers</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Duration</th>
                <th className="py-2.5 px-6 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {items.map((item) => {
                const isActive = item.id === activeId;
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isActive ? 'bg-blue-50/50' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 px-6 max-w-md">
                      <div className="font-medium text-slate-900 truncate">
                        {item.originalText}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {item.createdAt}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-800">{item.voiceName}</div>
                      <div className="text-xs text-slate-500">
                        {LANG_LABEL[item.language]} · {item.presetName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {item.mappings.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {item.durationSeconds.toFixed(1)}s
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelect(item)}
                          title="Load into waveform player"
                          className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:text-blue-700 hover:border-blue-200 transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          <span>Play</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReloadScript(item)}
                          title="Restore script to editor"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownload(item)}
                          title="Download WAV"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          title="Remove take"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
