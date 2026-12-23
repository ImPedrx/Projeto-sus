import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlayingFavicon } from "@/components/playing-favicon";

let playingId: number | null = null;
vi.mock("@/components/preview-player", () => ({
  usePreviewPlayer: () => ({ playingId }),
}));

let reducedMotion = false;
const href = () => document.querySelector('link[rel="icon"]')?.getAttribute("href");
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  playingId = null;
  reducedMotion = false;
  vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
  document.head.innerHTML = '<link rel="icon" type="image/svg+xml" href="/icon.svg?v1">';
});
afterEach(() => vi.useRealTimers());

describe("PlayingFavicon", () => {
  it("stays on the S while nothing plays", () => {
    render(<PlayingFavicon />);
    wait(5000);
    expect(href()).toBe("/icon.svg?v1");
  });

  it("alternates while playing and returns to the S on pause", () => {
    playingId = 1;
    const { rerender } = render(<PlayingFavicon />);
    wait(1500);
    expect(href()).toBe("/icon-orbit.svg");
    wait(1500);
    expect(href()).toBe("/icon.svg?v1");
    wait(1500);
    playingId = null;
    rerender(<PlayingFavicon />);
    expect(href()).toBe("/icon.svg?v1");
    wait(5000);
    expect(href()).toBe("/icon.svg?v1");
  });

  it("carries on when a page change replaces the icon tag", () => {
    playingId = 1;
    render(<PlayingFavicon />);
    wait(1500);
    document.head.innerHTML = '<link rel="icon" type="image/svg+xml" href="/icon.svg?v1">';
    wait(1500);
    expect(href()).toBe("/icon-orbit.svg");
    wait(1500);
    expect(href()).toBe("/icon.svg?v1");
  });

  it("keeps still for visitors who ask for reduced motion", () => {
    playingId = 1;
    reducedMotion = true;
    render(<PlayingFavicon />);
    wait(5000);
    expect(href()).toBe("/icon.svg?v1");
  });
});
