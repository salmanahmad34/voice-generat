export type AudioStitchItem =
  | { type: 'wav'; buffer: ArrayBuffer }
  | { type: 'pause'; durationMs: number };

export function splitScriptForClientChunks(text: string, maxChars = 900): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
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

export function splitDialogueForClientChunks(text: string, maxChars = 900): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const chunks: string[] = [];
  let current = '';

  for (const line of lines) {
    if (current && (current + '\n' + line).length > maxChars) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

function findWavDataRegion(bytes: Uint8Array): {
  headerEnd: number;
  dataSize: number;
  sampleRate: number;
} {
  if (
    bytes.length < 44 ||
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== 'RIFF'
  ) {
    return { headerEnd: 0, dataSize: bytes.length, sampleRate: 24000 };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sampleRate = view.getUint32(24, true) || 24000;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const size = view.getUint32(offset + 4, true);
    if (id === 'data') {
      return {
        headerEnd: offset + 8,
        dataSize: Math.min(size, bytes.length - (offset + 8)),
        sampleRate,
      };
    }
    offset += 8 + size;
  }

  return { headerEnd: 44, dataSize: Math.max(0, bytes.length - 44), sampleRate };
}

function trimAndTightenPcm(
  pcmBytes: Uint8Array,
  sampleRate: number,
  tightenGaps: boolean,
): Int16Array {
  const sampleCount = Math.floor(pcmBytes.length / 2);
  const samples = new Int16Array(sampleCount);
  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = view.getInt16(i * 2, true);
  }

  if (samples.length === 0) return samples;

  const threshold = 180; // ~ -45 dBFS silence floor

  // 1. Trim dead leading & trailing silence
  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) {
    start++;
  }
  if (start >= samples.length) {
    return new Int16Array(0);
  }

  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) {
    end--;
  }

  const leadPad = Math.min(start, Math.floor(sampleRate * 0.015)); // 15ms soft lead
  const tailPad = Math.min(samples.length - 1 - end, Math.floor(sampleRate * 0.035)); // 35ms soft tail
  const trimmed = samples.subarray(start - leadPad, end + 1 + tailPad);

  if (!tightenGaps) {
    return new Int16Array(trimmed);
  }

  // 2. Compress long internal silent pauses (> 180ms -> 110ms smooth breath)
  const maxSilentSamples = Math.floor(sampleRate * 0.18);
  const keepEdgeSamples = Math.floor(sampleRate * 0.055);
  const fadeSamples = Math.floor(sampleRate * 0.008);

  const output: number[] = [];
  let i = 0;

  while (i < trimmed.length) {
    if (Math.abs(trimmed[i]) < threshold) {
      const runStart = i;
      while (i < trimmed.length && Math.abs(trimmed[i]) < threshold) {
        i++;
      }
      const runLen = i - runStart;

      if (runLen > maxSilentSamples) {
        for (let k = 0; k < keepEdgeSamples && runStart + k < i; k++) {
          const factor = k >= keepEdgeSamples - fadeSamples ? (keepEdgeSamples - k) / fadeSamples : 1;
          output.push(Math.round(trimmed[runStart + k] * factor));
        }
        for (let k = keepEdgeSamples; k > 0 && i - k >= runStart; k--) {
          const idxFromEdge = keepEdgeSamples - k;
          const factor = idxFromEdge < fadeSamples ? idxFromEdge / fadeSamples : 1;
          output.push(Math.round(trimmed[i - k] * factor));
        }
      } else {
        for (let k = runStart; k < i; k++) {
          output.push(trimmed[k]);
        }
      }
    } else {
      output.push(trimmed[i]);
      i++;
    }
  }

  return Int16Array.from(output);
}

/**
 * Stitches ordered speech WAV buffers and explicit dramatic `[long pause]`
 * silence items into a single 24 kHz WAV Blob while removing unintended dead air.
 */
export function stitchAudioTimeline(
  items: AudioStitchItem[],
  options: { tightenGaps?: boolean } = {},
): {
  blob: Blob;
  durationSeconds: number;
} {
  const tightenGaps = options.tightenGaps ?? true;

  const firstWav = items.find((it): it is { type: 'wav'; buffer: ArrayBuffer } => it.type === 'wav');
  if (!firstWav) {
    return { blob: new Blob([], { type: 'audio/wav' }), durationSeconds: 0 };
  }

  const firstBytes = new Uint8Array(firstWav.buffer);
  const firstRegion = findWavDataRegion(firstBytes);
  const header = new Uint8Array(firstBytes.slice(0, firstRegion.headerEnd || 44));
  const sampleRate = firstRegion.sampleRate;

  type ProcessedPiece =
    | { type: 'pcm'; samples: Int16Array }
    | { type: 'silence'; sampleCount: number };

  const pieces: ProcessedPiece[] = [];
  const defaultJoinSamples = tightenGaps
    ? Math.floor(sampleRate * 0.06)
    : Math.floor(sampleRate * 0.14);

  for (const item of items) {
    if (item.type === 'pause') {
      const pauseSamples = Math.max(0, Math.floor(sampleRate * (item.durationMs / 1000)));
      if (pauseSamples > 0) {
        pieces.push({ type: 'silence', sampleCount: pauseSamples });
      }
    } else {
      const bytes = new Uint8Array(item.buffer);
      const region = findWavDataRegion(bytes);
      const rawPcm = bytes.subarray(region.headerEnd, region.headerEnd + region.dataSize);
      const cleaned = trimAndTightenPcm(rawPcm, region.sampleRate, tightenGaps);
      if (cleaned.length > 0) {
        if (pieces.length > 0 && pieces[pieces.length - 1].type === 'pcm') {
          pieces.push({ type: 'silence', sampleCount: defaultJoinSamples });
        }
        pieces.push({ type: 'pcm', samples: cleaned });
      }
    }
  }

  if (pieces.length === 0) {
    return {
      blob: new Blob([firstWav.buffer], { type: 'audio/wav' }),
      durationSeconds: Number((firstRegion.dataSize / (sampleRate * 2)).toFixed(2)),
    };
  }

  const totalSamples = pieces.reduce(
    (sum, piece) => sum + (piece.type === 'pcm' ? piece.samples.length : piece.sampleCount),
    0,
  );
  const totalPcmBytes = totalSamples * 2;
  const combined = new Uint8Array(header.length + totalPcmBytes);
  combined.set(header, 0);

  const outView = new DataView(combined.buffer);
  let byteCursor = header.length;

  for (const piece of pieces) {
    if (piece.type === 'silence') {
      byteCursor += piece.sampleCount * 2; // Already zero-initialized
      continue;
    }

    const chunk = piece.samples;
    const fadeLen = Math.min(Math.floor(sampleRate * 0.006), Math.floor(chunk.length / 4));

    for (let s = 0; s < chunk.length; s++) {
      let val = chunk[s];
      if (s < fadeLen) {
        val = Math.round(val * (s / fadeLen));
      } else if (s >= chunk.length - fadeLen) {
        val = Math.round(val * ((chunk.length - 1 - s) / fadeLen));
      }
      outView.setInt16(byteCursor, val, true);
      byteCursor += 2;
    }
  }

  if (combined.length >= 44) {
    outView.setUint32(4, combined.length - 8, true);
    outView.setUint32(header.length - 4, totalPcmBytes, true);
  }

  const byteRate =
    combined.length >= 32 ? outView.getUint32(28, true) || sampleRate * 2 : sampleRate * 2;
  const durationSeconds = Number((totalPcmBytes / byteRate).toFixed(2));

  return {
    blob: new Blob([combined], { type: 'audio/wav' }),
    durationSeconds,
  };
}

export function stitchWavBuffers(
  buffers: ArrayBuffer[],
  options: { tightenGaps?: boolean } = {},
): {
  blob: Blob;
  durationSeconds: number;
} {
  return stitchAudioTimeline(
    buffers.map((buffer) => ({ type: 'wav', buffer })),
    options,
  );
}
