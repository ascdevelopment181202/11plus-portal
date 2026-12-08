"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";

const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** Where the viewer's name sits. It moves between these so it cannot be cropped out of a recording. */
const SPOTS = ["top-[8%] left-[6%]", "top-[14%] right-[7%]", "bottom-[24%] left-[10%]", "bottom-[30%] right-[9%]", "top-[45%] left-[36%]"];

/**
 * The portal's video player.
 *
 * - It has its own controls, so there is no download or "save video" control at all.
 * - The viewer's name and the date are shown over the picture and move around, so a screen
 *   recording passed on to someone else shows whose login it came from. In full screen the
 *   whole player goes full screen, not just the picture, so the name stays on.
 * - The right-click menu is switched off on the picture.
 * - If the end of the video is silent, playback stops where the sound ends.
 */
export function ProtectedPlayer({
  src,
  title,
  watermark,
  playUntil,
  autoPlay = false,
}: {
  src: string;
  title: string;
  /** Shown over the picture. Leave out for the tutor's own preview. */
  watermark?: string;
  /** Stop here (seconds) instead of at the very end: the start of the silence at the end. */
  playUntil?: number | null;
  autoPlay?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(playUntil ?? 0);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  // Full screen is offered only where the browser can put the whole player (not just the picture) full screen.
  const canFull = useSyncExternalStore(
    () => () => undefined,
    () => document.fullscreenEnabled === true,
    () => false,
  );
  const [spot, setSpot] = useState(0);
  const [failed, setFailed] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Move the name every few seconds while the video plays.
  useEffect(() => {
    if (!watermark || !playing) return;
    const timer = setInterval(() => setSpot((current) => (current + 1) % SPOTS.length), 7000);
    return () => clearInterval(timer);
  }, [watermark, playing]);

  const end = useCallback(() => {
    const element = video.current;
    if (!element) return;
    element.pause();
    setPlaying(false);
    setFinished(true);
  }, []);

  function onTime() {
    const element = video.current;
    if (!element) return;
    setTime(element.currentTime);
    if (playUntil && element.currentTime >= playUntil) end();
  }

  function toggle() {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      if (finished || (length > 0 && element.currentTime >= length - 0.05)) element.currentTime = 0;
      setFinished(false);
      void element.play().catch(() => setPlaying(false));
    } else element.pause();
  }

  function seek(value: number) {
    const element = video.current;
    if (!element) return;
    element.currentTime = Math.min(value, length || value);
    setTime(element.currentTime);
    setFinished(false);
  }

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen().catch(() => undefined);
  }

  const control = "inline-flex size-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white";

  return (
    <div ref={box} className={`relative overflow-hidden bg-black ${full ? "flex h-full w-full items-center" : "aspect-video w-full rounded-(--radius-card)"}`} onContextMenu={(event) => event.preventDefault()}>
      <video
        ref={video}
        src={src}
        autoPlay={autoPlay}
        playsInline
        preload="metadata"
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        disableRemotePlayback
        aria-label={title}
        className="h-full w-full"
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={end}
        onTimeUpdate={onTime}
        onLoadedMetadata={(event) => setLength(playUntil ?? event.currentTarget.duration)}
        onError={() => setFailed(true)}
      />

      {watermark ? (
        <p aria-hidden="true" data-watermark className={`pointer-events-none absolute ${SPOTS[spot]} rounded-md px-2 py-1 text-[clamp(0.7rem,1.6vw,1rem)] font-semibold text-white/55 select-none [text-shadow:0_1px_2px_rgb(0_0_0/0.7)]`}>
          {watermark}
        </p>
      ) : null}

      {failed ? (
        <p role="alert" className="absolute inset-0 flex items-center justify-center bg-black/80 p-6 text-center font-semibold text-white">
          This video cannot be played right now. Go back and try again.
        </p>
      ) : !playing ? (
        <button type="button" onClick={toggle} aria-label={finished ? `Watch ${title} again` : `Play ${title}`} className="absolute inset-0 m-auto flex size-20 items-center justify-center rounded-full bg-white/90 text-pen-dark shadow-xl hover:bg-white">
          <Play aria-hidden="true" className="ml-1 size-9" fill="currentColor" />
        </button>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-linear-to-t from-black/75 to-transparent px-2 pt-8 pb-1.5">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={control}>
          {playing ? <Pause aria-hidden="true" className="size-5" fill="currentColor" /> : <Play aria-hidden="true" className="size-5" fill="currentColor" />}
        </button>
        <span className="min-w-[5.2rem] text-center text-[0.85rem] font-semibold text-white tabular-nums">
          {clock(time)} / {clock(length)}
        </span>
        <input
          type="range"
          min={0}
          max={length || 0}
          step={0.1}
          value={Math.min(time, length || 0)}
          onChange={(event) => seek(event.target.valueAsNumber)}
          aria-label="Position in the video"
          aria-valuetext={`${clock(time)} of ${clock(length)}`}
          className="h-11 min-w-0 flex-1 accent-white"
        />
        <button
          type="button"
          onClick={() => {
            if (video.current) video.current.muted = !muted;
            setMuted(!muted);
          }}
          aria-label={muted ? "Turn the sound on" : "Turn the sound off"}
          className={control}
        >
          {muted ? <VolumeX aria-hidden="true" className="size-5" /> : <Volume2 aria-hidden="true" className="size-5" />}
        </button>
        {canFull ? (
          <button type="button" onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className={control}>
            {full ? <Minimize aria-hidden="true" className="size-5" /> : <Maximize aria-hidden="true" className="size-5" />}
          </button>
        ) : null}
      </div>
    </div>
  );
}
