import { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { analyzeAudioPcm, type BeatAnalysisResult } from '../audio/beatAnalyzer';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function BeatPlayerBar() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadTokenRef = useRef(0);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [trackName, setTrackName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [analysisStatus, setAnalysisStatus] = useState<
    'idle' | 'analyzing' | 'ready' | 'error'
  >('idle');
  const [beatAnalysis, setBeatAnalysis] = useState<BeatAnalysisResult | null>(
    null
  );
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
    audio.muted = isMuted;
  }, [volume, isMuted, audioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.loop = isLooping;
  }, [isLooping, audioUrl]);

  const loadAudioFile = async (file: File) => {
    loadTokenRef.current += 1;
    const token = loadTokenRef.current;

    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;

    setAudioUrl(nextUrl);
    setTrackName(file.name);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    setBeatAnalysis(null);
    setAnalysisStatus('analyzing');

    try {
      const buffer = await file.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;

      if (!AudioCtx) {
        if (loadTokenRef.current === token) {
          setAnalysisStatus('error');
        }
        return;
      }

      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(buffer);
        const len = decoded.length;
        const channels = decoded.numberOfChannels;
        const mono = new Float32Array(len);

        for (let c = 0; c < channels; c++) {
          const chData = decoded.getChannelData(c);
          for (let i = 0; i < len; i++) {
            mono[i] += chData[i] / channels;
          }
        }

        // Yield once before running synchronous FFT + autocorrelation DSP
        await new Promise((resolve) => window.setTimeout(resolve, 0));

        const result = analyzeAudioPcm(mono, decoded.sampleRate);
        if (loadTokenRef.current === token) {
          setBeatAnalysis(result);
          setDuration((prev) => (prev > 0 ? prev : result.durationSeconds));
          setAnalysisStatus('ready');
        }
      } finally {
        await ctx.close().catch(() => {});
      }
    } catch {
      if (loadTokenRef.current === token) {
        setAnalysisStatus('error');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void loadAudioFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void loadAudioFile(file);
    }
  };

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setAudioError('Playback blocked or unsupported audio format.');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const handleClearBeat = () => {
    loadTokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setAudioUrl(null);
    setTrackName('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setBeatAnalysis(null);
    setAnalysisStatus('idle');
    setAudioError(null);
  };

  const effectiveDuration =
    duration > 0 ? duration : beatAnalysis?.durationSeconds ?? 0;

  return (
    <div
      className={`px-3 lg:px-4 py-2 border-b border-slate-200 dark:border-[#1E2430] shrink-0 transition-colors ${
        isDragging
          ? 'bg-amber-500/10 border-amber-500/40'
          : 'bg-slate-50/90 dark:bg-[#12151C]'
      }`}
      role="region"
      aria-label="Beat Audio Player and Tempo Key Finder"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Import beat audio file"
      />

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onError={() =>
            setAudioError('Unable to decode this audio file in your browser.')
          }
        />
      )}

      {!audioUrl ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#262E3D] bg-white dark:bg-[#171C26] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              Import Beat
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Load or drop an audio beat (.mp3, .wav, .m4a) to auto-detect BPM
              &amp; key
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {/* Left: Transport controls + Track Name */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={Boolean(audioError)}
              aria-label={isPlaying ? 'Pause beat' : 'Play beat'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-40 shrink-0 cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart beat from beginning"
              title="Restart from 0:00"
              className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-[#1E2430] shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-pressed={isLooping}
              onClick={() => setIsLooping((v) => !v)}
              aria-label={isLooping ? 'Disable beat loop' : 'Enable beat loop'}
              title="Loop beat"
              className={`p-1.5 rounded-md border transition-colors shrink-0 cursor-pointer ${
                isLooping
                  ? 'bg-white dark:bg-[#171C26] text-amber-600 dark:text-amber-400 border-slate-300 dark:border-[#2A3344]'
                  : 'text-slate-400 border-transparent hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <Music2
                className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block"
                aria-hidden="true"
              />
              <span
                className="text-xs font-medium text-slate-800 dark:text-slate-200 max-w-[130px] sm:max-w-[180px] truncate"
                title={trackName}
                data-testid="beat-track-name"
              >
                {trackName}
              </span>
            </div>
          </div>

          {/* Center: Seek Scrubber & Time */}
          <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 sm:min-w-[160px] max-w-md order-3 sm:order-2">
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={effectiveDuration > 0 ? effectiveDuration : 100}
              step={0.1}
              value={Math.min(currentTime, effectiveDuration || 100)}
              onChange={handleSeek}
              aria-label="Seek beat position"
              className="flex-1 min-w-0 h-1.5 accent-amber-500 cursor-pointer"
            />
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {formatTime(effectiveDuration)}
            </span>
          </div>

          {/* Right: Auto-Detected BPM & Key + Volume + Swap/Remove */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 order-2 sm:order-3">
            {audioError ? (
              <span className="text-xs text-rose-600 dark:text-rose-400">
                {audioError}
              </span>
            ) : analysisStatus === 'analyzing' ? (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-slate-200/70 dark:bg-[#171C26] text-slate-600 dark:text-slate-300"
                data-testid="beat-analyzing-status"
              >
                <Loader2
                  className="w-3 h-3 animate-spin text-amber-500"
                  aria-hidden="true"
                />
                Detecting BPM &amp; Key...
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                <span
                  data-testid="beat-bpm-badge"
                  title={
                    beatAnalysis?.bpm
                      ? `Auto-detected tempo: ${beatAnalysis.bpm} BPM`
                      : 'Tempo could not be detected'
                  }
                  className="inline-flex items-center px-2 py-1 text-xs font-mono font-semibold tabular-nums rounded-md border border-slate-200 dark:border-[#262E3D] bg-white dark:bg-[#171C26] text-slate-900 dark:text-amber-300 whitespace-nowrap"
                >
                  {beatAnalysis?.bpm ? `${beatAnalysis.bpm} BPM` : '— BPM'}
                </span>

                <span
                  data-testid="beat-key-badge"
                  title={
                    beatAnalysis?.key
                      ? `Auto-detected musical key: ${beatAnalysis.key}`
                      : 'Musical key not detected'
                  }
                  className="inline-flex items-center px-2 py-1 text-xs font-mono font-semibold rounded-md border border-slate-200 dark:border-[#262E3D] bg-white dark:bg-[#171C26] text-slate-900 dark:text-teal-300 whitespace-nowrap"
                >
                  {beatAnalysis?.key ?? 'Key —'}
                </span>
              </div>
            )}

            {/* Volume */}
            <div className="hidden sm:flex items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Unmute beat' : 'Mute beat'}
                className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  if (val > 0 && isMuted) setIsMuted(false);
                }}
                aria-label="Beat volume"
                className="w-16 h-1.5 accent-amber-500 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change beat audio file"
              title="Import a different beat"
              className="px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-[#262E3D] bg-white dark:bg-[#171C26] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              Swap
            </button>

            <button
              type="button"
              onClick={handleClearBeat}
              aria-label="Remove imported beat"
              title="Remove beat"
              className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-[#1E2430] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
