import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlayerBar } from "@/components/player-bar";
import {
  PreviewPlayerProvider,
  usePreviewPlayer,
  type PreviewTrack,
} from "@/components/preview-player";

vi.mock("next/navigation", () => ({ usePathname: () => "/tracks" }));

const track = (id: number, title: string): PreviewTrack => ({
  id,
  title,
  slug: title.toLowerCase(),
  coverUrl: null,
  previewUrl: `https://example.com/${id}.mp3`,
  durationSeconds: 120,
});
const queue = [track(1, "Lilith"), track(2, "Throe")];

let audio: HTMLAudioElement;
let play: ReturnType<typeof vi.fn>;

// jsdom ships no media playback, so play and pause only report themselves.
beforeEach(() => {
  audio = document.createElement("audio");
  play = vi.fn(async () => void audio.dispatchEvent(new Event("play")));
  audio.play = play as unknown as typeof audio.play;
  audio.pause = () => void audio.dispatchEvent(new Event("pause"));
  audio.load = () => {};
  vi.stubGlobal("Audio", function () {
    return audio;
  });
});

function List() {
  const { toggle, playingId } = usePreviewPlayer();
  return queue.map((item) => (
    <button key={item.id} onClick={() => toggle(item, queue)}>
      {`card ${item.title} ${playingId === item.id ? "on" : "off"}`}
    </button>
  ));
}

async function startFirst() {
  render(
    <PreviewPlayerProvider>
      <List />
      <PlayerBar />
    </PreviewPlayerProvider>,
  );
  expect(screen.queryByRole("region")).toBeNull();
  await userEvent.click(screen.getByText("card Lilith off"));
}

const button = (name: string) => screen.getByRole("button", { name });

function elapse(seconds: number) {
  act(() => {
    audio.currentTime = seconds;
    audio.dispatchEvent(new Event("timeupdate"));
  });
}

describe("PlayerBar", () => {
  it("appears with the track once a preview starts", async () => {
    await startFirst();
    expect(screen.getByRole("region", { name: "Preview player" })).toHaveTextContent("Lilith");
    expect(screen.getByText("card Lilith on")).toBeInTheDocument();
  });

  it("resumes from where it paused instead of restarting", async () => {
    await startFirst();
    elapse(42);
    await userEvent.click(button("Pause Lilith"));
    expect(screen.getByText("card Lilith off")).toBeInTheDocument();
    await userEvent.click(button("Play Lilith"));
    expect(play).toHaveBeenCalledTimes(2);
    expect(audio.currentTime).toBe(42);
  });

  it("seeks", async () => {
    await startFirst();
    fireEvent.change(screen.getByLabelText("Track position"), { target: { value: "60" } });
    expect(audio.currentTime).toBe(60);
    expect(screen.getByText("1:00 / 2:00")).toBeInTheDocument();
  });

  it("steps through the list and stops at its end", async () => {
    await startFirst();
    await userEvent.click(button("Next track"));
    expect(audio.src).toBe("https://example.com/2.mp3");
    expect(button("Next track")).toBeDisabled();
    audio.currentTime = 0;
    await userEvent.click(button("Previous track"));
    expect(audio.src).toBe("https://example.com/1.mp3");
  });

  it("restarts the track when previous is pressed well into it", async () => {
    await startFirst();
    await userEvent.click(button("Next track"));
    elapse(30);
    await userEvent.click(button("Previous track"));
    expect(audio.src).toBe("https://example.com/2.mp3");
    expect(audio.currentTime).toBe(0);
  });

  it("says so when the file does not load", async () => {
    play.mockRejectedValueOnce(new DOMException("no source", "NotSupportedError"));
    await startFirst();
    expect(screen.getByRole("alert")).toHaveTextContent("failed to load");
  });

  it("stops and disappears when closed", async () => {
    await startFirst();
    await userEvent.click(button("Close player"));
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getByText("card Lilith off")).toBeInTheDocument();
  });
});
