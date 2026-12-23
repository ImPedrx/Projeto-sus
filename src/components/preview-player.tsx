"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { StoreBeat } from "@/lib/beats/queries";

export type PreviewTrack = Pick<
  StoreBeat,
  "id" | "title" | "slug" | "coverUrl" | "previewUrl" | "durationSeconds"
>;

type PlayerState = {
  // The track loaded in the player, which stays put while paused.
  track: PreviewTrack | null;
  // Set only while sound is coming out, which is what the cards light up on.
  playingId: number | null;
  failed: boolean;
  hasNext: boolean;
  volume: number;
  toggle: (track: PreviewTrack, queue?: PreviewTrack[]) => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  close: () => void;
};

type Progress = { currentTime: number; duration: number };

const PreviewPlayerContext = createContext<PlayerState | null>(null);

// Kept apart from the rest because it changes several times a second: only the
// player bar reads it, so the cards do not re-render along with the clock.
const PreviewProgressContext = createContext<Progress>({
  currentTime: 0,
  duration: 0,
});

// Past this point "previous" restarts the track instead of leaving it.
const RESTART_AFTER_SECONDS = 3;

export function PreviewPlayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [track, setTrack] = useState<PreviewTrack | null>(null);
  const [queue, setQueue] = useState<PreviewTrack[]>([]);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [volume, setVolumeState] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    audio.addEventListener("play", () => setPlaying(true));
    audio.addEventListener("pause", () => setPlaying(false));
    audio.addEventListener("ended", () => {
      audio.currentTime = 0;
      setCurrentTime(0);
      setPlaying(false);
    });
    audio.addEventListener("timeupdate", () => setCurrentTime(audio.currentTime));
    audio.addEventListener("durationchange", () =>
      setMediaDuration(Number.isFinite(audio.duration) ? audio.duration : 0),
    );
    audioRef.current = audio;
    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  const start = useCallback((audio: HTMLAudioElement) => {
    setFailed(false);
    audio.play().catch((error: unknown) => {
      // Switching tracks aborts the pending play() of the one before; that is
      // not a failure of the track now loading.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPlaying(false);
      setFailed(true);
    });
  }, []);

  const load = useCallback(
    (nextTrack: PreviewTrack) => {
      const audio = audioRef.current;
      if (!audio || !nextTrack.previewUrl) return;

      // One preview at a time: reusing a single element means starting a beat
      // stops whatever was playing without any bookkeeping per card.
      audio.pause();
      audio.src = nextTrack.previewUrl;
      setTrack(nextTrack);
      setCurrentTime(0);
      setMediaDuration(0);
      start(audio);
    },
    [start],
  );

  const toggle = useCallback(
    (target: PreviewTrack, targetQueue?: PreviewTrack[]) => {
      const audio = audioRef.current;
      if (!audio) return;

      // The queue is whatever list the beat was started from. The bar's own
      // button passes none, which keeps the current one.
      if (targetQueue) setQueue(targetQueue.filter((item) => item.previewUrl));

      if (track?.id !== target.id) {
        load(target);
      } else if (playing) {
        audio.pause();
      } else {
        // An element that errored stays errored until it is loaded again.
        if (audio.error) audio.load();
        start(audio);
      }
    },
    [track, playing, load, start],
  );

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const index = track ? queue.findIndex((item) => item.id === track.id) : -1;
  const nextTrack = index >= 0 ? queue[index + 1] : undefined;
  const previousTrack = index > 0 ? queue[index - 1] : undefined;

  const next = useCallback(() => {
    if (nextTrack) load(nextTrack);
  }, [nextTrack, load]);

  const previous = useCallback(() => {
    const elapsed = audioRef.current?.currentTime ?? 0;
    if (previousTrack && elapsed <= RESTART_AFTER_SECONDS) load(previousTrack);
    else seek(0);
  }, [previousTrack, load, seek]);

  const setVolume = useCallback((value: number) => {
    if (audioRef.current) audioRef.current.volume = value;
    setVolumeState(value);
  }, []);

  const close = useCallback(() => {
    audioRef.current?.pause();
    setTrack(null);
  }, []);

  const playingId = playing && track ? track.id : null;
  const hasNext = nextTrack !== undefined;

  const value = useMemo(
    () => ({
      track,
      playingId,
      failed,
      hasNext,
      volume,
      toggle,
      next,
      previous,
      seek,
      setVolume,
      close,
    }),
    [track, playingId, failed, hasNext, volume, toggle, next, previous, seek, setVolume, close],
  );

  // The catalogue's stored duration fills in until the file reports its own.
  const duration = mediaDuration || track?.durationSeconds || 0;
  const progress = useMemo(() => ({ currentTime, duration }), [currentTime, duration]);

  return (
    <PreviewPlayerContext.Provider value={value}>
      <PreviewProgressContext.Provider value={progress}>
        {children}
      </PreviewProgressContext.Provider>
    </PreviewPlayerContext.Provider>
  );
}

export function usePreviewPlayer() {
  const context = useContext(PreviewPlayerContext);
  if (!context) {
    throw new Error("usePreviewPlayer precisa estar dentro de PreviewPlayerProvider");
  }
  return context;
}

export function usePreviewProgress() {
  return useContext(PreviewProgressContext);
}
