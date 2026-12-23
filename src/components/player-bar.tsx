"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { usePreviewPlayer, usePreviewProgress } from "@/components/preview-player";
import { formatDuration } from "@/lib/beats/format";
import { waveformFor } from "@/lib/beats/waveform";
import { copyFor, localeFromPathname } from "@/lib/i18n";

const iconButton =
  "flex size-9 shrink-0 items-center justify-center text-muted transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

// Floats at the bottom centre of the storefront from the first play until it is
// closed. It lives in the layout, so the music carries on between pages.
export function PlayerBar() {
  // Read here rather than taken from the layout: a shared layout does not
  // render again when the visitor switches language.
  const t = copyFor(localeFromPathname(usePathname()));
  const { track, playingId, failed, hasNext, volume, toggle, next, previous, setVolume, close } =
    usePreviewPlayer();
  const lastVolume = useRef(1);

  if (!track) return null;

  const playing = playingId === track.id;
  const muted = volume === 0;

  function toggleMute() {
    if (!muted) lastVolume.current = volume;
    setVolume(muted ? lastVolume.current : 0);
  }

  return (
    <>
      {/* Room for the bar, so it never covers the end of the page. */}
      <div aria-hidden className="h-36 sm:h-28" />

      <section
        aria-label={t.playerLabel}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-30 w-[min(46rem,calc(100vw-1.5rem))] -translate-x-1/2 border border-border bg-surface/95 shadow-2xl shadow-black backdrop-blur transition-[opacity,translate] duration-300 starting:translate-y-4 starting:opacity-0"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:flex-nowrap sm:gap-x-4">
          <div className="relative size-12 shrink-0 overflow-hidden border border-border bg-surface-raised">
            {track.coverUrl && (
              <Image
                src={track.coverUrl}
                alt=""
                fill
                sizes="64px"
                // The optimiser passes an animated GIF through untouched, so
                // going through it would only download the same file twice.
                unoptimized={/\.gif$/i.test(track.coverUrl)}
                className="object-cover"
              />
            )}
          </div>

          <div className="min-w-0 flex-1 sm:w-32 sm:flex-none">
            <p className="display truncate text-sm leading-tight" title={track.title}>
              {track.title}
            </p>
            {failed ? (
              <p role="alert" className="mono mt-1 text-[11px] text-foreground">
                {t.playerError}
              </p>
            ) : (
              <Clock />
            )}
          </div>

          <div className="flex shrink-0 items-center">
            <button type="button" onClick={previous} aria-label={t.playerPrevious} className={iconButton}>
              <svg viewBox="0 0 14 14" className="size-3.5 fill-current" aria-hidden>
                <rect x="0" y="0" width="2.5" height="14" />
                <path d="M14 0L3.5 7 14 14z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => toggle(track)}
              aria-label={playing ? t.cardPauseLabel(track.title) : t.cardPlayLabel(track.title)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-80"
            >
              <svg viewBox="0 0 12 14" className="size-3.5 fill-current" aria-hidden>
                {playing ? <path d="M0 0h4v14H0zM8 0h4v14H8z" /> : <path d="M1 0l11 7-11 7z" />}
              </svg>
            </button>
            <button
              type="button"
              onClick={next}
              disabled={!hasNext}
              aria-label={t.playerNext}
              className={iconButton}
            >
              <svg viewBox="0 0 14 14" className="size-3.5 fill-current" aria-hidden>
                <path d="M0 0l10.5 7L0 14z" />
                <rect x="11.5" y="0" width="2.5" height="14" />
              </svg>
            </button>
          </div>

          <SeekBar slug={track.slug} label={t.playerSeek} />

          {/* Phones have hardware buttons, and iOS ignores volume set by a page. */}
          <div className="hidden shrink-0 items-center md:flex">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? t.playerUnmute : t.playerMute}
              className={iconButton}
            >
              <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current" aria-hidden>
                <path d="M1.5 5.5h3L8.5 2v12l-4-3.5h-3z" className="fill-current" />
                {muted ? (
                  <path d="M11 6l4 4M15 6l-4 4" strokeWidth="1.4" />
                ) : (
                  <path d="M11 5.5a3.5 3.5 0 010 5M13 3.5a6.4 6.4 0 010 9" strokeWidth="1.4" />
                )}
              </svg>
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label={t.playerVolume}
              className="h-1 w-16 cursor-pointer accent-foreground"
            />
          </div>

          <button type="button" onClick={close} aria-label={t.playerClose} className={iconButton}>
            <svg viewBox="0 0 12 12" className="size-3 fill-none stroke-current" aria-hidden>
              <path d="M1 1l10 10M11 1L1 11" strokeWidth="1.5" />
            </svg>
          </button>
        </div>
      </section>
    </>
  );
}

function Clock() {
  const { currentTime, duration } = usePreviewProgress();
  return (
    <p className="mono mt-1 text-[11px] whitespace-nowrap text-muted tabular-nums">
      {formatDuration(Math.floor(currentTime))}
      {duration > 0 && ` / ${formatDuration(Math.floor(duration))}`}
    </p>
  );
}

// The beat's own waveform is the progress bar. A native range lies invisible on
// top of it, which brings dragging, touch and the arrow keys along for free.
function SeekBar({ slug, label }: { slug: string; label: string }) {
  const { seek } = usePreviewPlayer();
  const { currentTime, duration } = usePreviewProgress();
  const bars = waveformFor(slug, 64);
  const played = duration > 0 ? currentTime / duration : 0;

  return (
    <div className="relative order-last h-8 w-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground sm:order-none sm:w-auto sm:min-w-0 sm:flex-1">
      <div aria-hidden className="flex h-full items-center gap-[2px]">
        {bars.map((height, index) => (
          <span
            key={index}
            style={{ height: `${height * 100}%` }}
            className={`min-w-0 flex-1 rounded-[1px] ${
              index / bars.length < played ? "bg-foreground" : "bg-muted/40"
            }`}
          />
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={1}
        value={Math.min(currentTime, duration)}
        disabled={duration === 0}
        onChange={(event) => seek(Number(event.target.value))}
        aria-label={label}
        aria-valuetext={`${formatDuration(Math.floor(currentTime))} / ${formatDuration(Math.floor(duration))}`}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
      />
    </div>
  );
}
