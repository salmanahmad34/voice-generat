import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, Volume2, VolumeX } from 'lucide-react';

interface WaveformPlayerProps {
  audioUrl: string | null;
  title: string;
  durationSeconds: number;
  isGenerating: boolean;
  onDownload: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DEFAULT_BARS = Array.from({ length: 72 }, (_, i) => {
  const wave = Math.sin(i * 0.35) * 0.25 + Math.cos(i * 0.18) * 0.15 + 0.45;
  return Math.max(0.14, Math.min(0.92, wave));
});

export function WaveformPlayer({
  audioUrl,
  title,
  durationSeconds,
  isGenerating,
  onDownload,
}: WaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSeconds);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [peaks, setPeaks] = useState<number[]>(DEFAULT_BARS);

  // Extract real waveform amplitude peaks whenever a new WAV url loads
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(durationSeconds);

    if (!audioUrl) {
      setPeaks(DEFAULT_BARS);
      return;
    }

    let cancelled = false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    fetch(audioUrl)
      .then((r) => r.arrayBuffer())
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => {
        if (cancelled) return;
        const channel = decoded.getChannelData(0);
        const barCount = 72;
        const blockSize = Math.max(1, Math.floor(channel.length / barCount));
        const nextPeaks: number[] = [];
        let maxPeak = 0.01;

        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          const start = i * blockSize;
          for (let j = 0; j < blockSize && start + j < channel.length; j++) {
            const val = Math.abs(channel[start + j]);
            if (val > sum) sum = val;
          }
          if (sum > maxPeak) maxPeak = sum;
          nextPeaks.push(sum);
        }

        setPeaks(nextPeaks.map((p) => Math.max(0.12, Math.min(1, p / maxPeak))));
        if (decoded.duration && Number.isFinite(decoded.duration)) {
          setDuration(decoded.duration);
        }
      })
      .catch(() => {
        if (!cancelled) setPeaks(DEFAULT_BARS);
      })
      .finally(() => {
        ctx.close().catch(() => {});
      });

    return () => {
      cancelled = true;
    };
  }, [audioUrl, durationSeconds]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(() => {});
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const next = Math.max(0, Math.min(duration, ratio * duration));
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <section
      aria-label="Voiceover Output Player"
      className="bg-white border border-slate-200 rounded-xl p-5"
    >
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onTimeUpdate={() => {
            if (audioRef.current) {
              setCurrentTime(audioRef.current.currentTime);
            }
          }}
          onLoadedMetadata={() => {
            if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
              setDuration(audioRef.current.duration);
            }
          }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 truncate">
            {isGenerating ? 'Synthesizing Voiceover Audio...' : audioUrl ? title : 'Studio Audio Output'}
          </h3>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span>24 kHz WAV</span>
            <span aria-hidden="true">·</span>
            <span>16-bit Mono</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg">
            {[0.85, 1, 1.15, 1.25].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                disabled={!audioUrl || isGenerating}
                className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                  playbackRate === rate
                    ? 'bg-white text-slate-900 shadow-xs font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            disabled={!audioUrl || isGenerating}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={!audioUrl || isGenerating}
            className="h-9 px-3.5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download WAV</span>
          </button>
        </div>
      </div>

      <div className="pt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={togglePlay}
          disabled={!audioUrl || isGenerating}
          aria-label={isPlaying ? 'Pause voiceover' : 'Play voiceover'}
          className="h-11 w-11 rounded-full bg-blue-700 hover:bg-blue-800 text-white inline-flex items-center justify-center shrink-0 disabled:bg-slate-200 disabled:text-slate-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        {isGenerating ? (
          <div className="flex-1 h-14 flex items-center gap-1.5 px-2">
            {DEFAULT_BARS.slice(0, 48).map((_, idx) => (
              <div
                key={idx}
                className="flex-1 bg-slate-200 rounded-full animate-pulse"
                style={{ height: `${22 + ((idx * 17) % 55)}%` }}
              />
            ))}
          </div>
        ) : !audioUrl ? (
          <div className="flex-1 h-14 flex items-center justify-between px-3 rounded-lg bg-slate-50 border border-dashed border-slate-200">
            <span className="text-xs text-slate-500">
              Click <strong className="font-medium text-slate-700">Generate Voiceover</strong> above to hear the Hindi / English narration with spoken numbers.
            </span>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-2">
            <div
              role="slider"
              tabIndex={0}
              aria-label="Audio playback progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width;
                handleSeek(ratio);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') handleSeek(progressRatio + 0.05);
                if (e.key === 'ArrowLeft') handleSeek(progressRatio - 0.05);
              }}
              className="h-14 flex items-center gap-[3px] cursor-pointer group py-1"
            >
              {peaks.map((peak, idx) => {
                const barPos = idx / peaks.length;
                const isActive = barPos <= progressRatio;
                return (
                  <div
                    key={idx}
                    className={`flex-1 rounded-full transition-colors ${
                      isActive ? 'bg-blue-700' : 'bg-slate-200 group-hover:bg-slate-300'
                    }`}
                    style={{ height: `${Math.round(peak * 100)}%` }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
