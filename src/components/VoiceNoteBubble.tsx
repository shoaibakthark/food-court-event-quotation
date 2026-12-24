import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Mic } from 'lucide-react';
import { loadVoiceClip } from '../lib/audioStore';
import { formatDuration } from '../lib/formatters';

interface VoiceNoteBubbleProps {
  messageId: string;
  sessionUrl?: string;
  hasStoredClip?: boolean;
  durationHintSec?: number;
  label?: string;
  compact?: boolean;
}

const BAR_COUNT = 26;

function buildWaveformHeights(seed: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i++) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const norm = ((hash >>> 0) % 100) / 100;
    // Shape slightly louder toward middle for natural speech feel
    const envelope = 0.45 + 0.55 * Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
    bars.push(Math.max(22, Math.min(100, Math.round((25 + norm * 75) * envelope))));
  }
  return bars;
}

export function VoiceNoteBubble({
  messageId,
  sessionUrl,
  hasStoredClip = false,
  durationHintSec,
  label,
  compact = false,
}: VoiceNoteBubbleProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string>(sessionUrl || '');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHintSec || 0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const createdObjectUrlRef = useRef<string>('');

  const bars = useMemo(() => buildWaveformHeights(messageId), [messageId]);

  useEffect(() => {
    if (sessionUrl) {
      setResolvedUrl(sessionUrl);
      return;
    }
    if (!hasStoredClip) return;

    let cancelled = false;
    loadVoiceClip(messageId).then((blob) => {
      if (cancelled || !blob) return;
      const objUrl = URL.createObjectURL(blob);
      createdObjectUrlRef.current = objUrl;
      setResolvedUrl(objUrl);
    });

    return () => {
      cancelled = true;
      if (createdObjectUrlRef.current) {
        URL.revokeObjectURL(createdObjectUrlRef.current);
        createdObjectUrlRef.current = '';
      }
    };
  }, [messageId, sessionUrl, hasStoredClip]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !resolvedUrl) return;
    if (el.paused) {
      el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  };

  const handleScrub = (index: number) => {
    const el = audioRef.current;
    if (!el || !duration || !Number.isFinite(duration)) return;
    const pct = Math.max(0, Math.min(1, (index + 0.5) / BAR_COUNT));
    el.currentTime = pct * duration;
    setCurrentTime(el.currentTime);
  };

  const cycleSpeed = () => {
    setPlaybackRate((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  if (!resolvedUrl) {
    // Fallback compact badge if audio clip wasn't persisted (e.g. Web Speech API live dictation)
    return (
      <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-bold text-[#14633E]">
        <Mic className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">
          {label || `Voice${durationHintSec ? ` · ${formatDuration(durationHintSec)}` : ''}`}
        </span>
      </div>
    );
  }

  return (
    <div className={`mb-1.5 flex items-center gap-2.5 ${compact ? 'w-full' : 'w-[248px] max-w-full'}`}>
      <audio
        ref={audioRef}
        src={resolvedUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      {/* Play / Pause circular WhatsApp button */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E7A50] text-white shadow-sm transition hover:bg-[#176340] active:scale-95"
      >
        {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
      </button>

      {/* Waveform + duration/speed row */}
      <div className="min-w-0 flex-1">
        <div className="flex h-[22px] items-center gap-[2px]" role="group" aria-label="Voice waveform">
          {bars.map((pct, i) => {
            const filled = i / BAR_COUNT <= progress && (playing || currentTime > 0);
            return (
              <button
                key={i}
                type="button"
                onClick={() => handleScrub(i)}
                aria-label={`Seek to ${Math.round((i / BAR_COUNT) * 100)}%`}
                className="flex h-full flex-1 items-center focus:outline-none"
              >
                <span
                  className={`block w-full rounded-full transition-colors ${
                    filled ? 'bg-[#1E7A50]' : 'bg-[#8CB89C]'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-0.5 flex items-center justify-between text-[10px] font-semibold tabular-nums text-[#4E6C59]">
          <span>{formatDuration(playing || currentTime > 0 ? currentTime : duration)}</span>
          <div className="flex items-center gap-1.5">
            {label && <span className="max-w-[100px] truncate font-normal opacity-80">{label}</span>}
            <button
              type="button"
              onClick={cycleSpeed}
              title="Change playback speed"
              className="rounded-full bg-[#1E7A50]/15 px-1.5 py-[0.5px] text-[9.5px] font-bold text-[#145C3B] hover:bg-[#1E7A50]/25"
            >
              {playbackRate}×
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
