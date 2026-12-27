"use client";
/**
 * Lesson video player for children: big play button, seek bar, back 10 s, optional captions (WebVTT)
 * and transcript, keyboard operable (Space/K play, arrows skip, C captions).
 *
 * The video comes from a short-lived signed CloudFront link. There is no download button, no
 * right-click menu and no picture-in-picture (basic protection; see project-docs/AWS_SETUP.md).
 * Progress is reported every 10 seconds while playing, on pause and at the end.
 */
import * as React from "react";
import { Captions, FileText, Pause, Play, RefreshCw, RotateCcw } from "lucide-react";
import { cn, formatDuration } from "@/lib/utils";

interface Cue {
  start: number;
  end: number;
  text: string;
}

function parseVtt(src: string): Cue[] {
  const toSec = (t: string) => {
    const p = t.trim().split(":").map(Number);
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
  };
  return src
    .split(/\r?\n\r?\n/)
    .map((block) => {
      const lines = block.split(/\r?\n/).filter(Boolean);
      const i = lines.findIndex((l) => l.includes("-->"));
      if (i < 0) return null;
      const [a, b] = lines[i].split("-->");
      return { start: toSec(a), end: toSec(b.split(" ")[1] ?? b), text: lines.slice(i + 1).join(" ") };
    })
    .filter((c): c is Cue => !!c);
}

const REPORT_EVERY_SEC = 10;

export function VideoPlayer({
  src,
  title,
  captionsUrl,
  transcript,
  startAt = 0,
  onProgress,
  onEnded,
  onRetry,
}: {
  src: string;
  title: string;
  captionsUrl?: string;
  transcript?: string;
  startAt?: number;
  /** Current position and the video's length, in seconds. */
  onProgress?: (positionSec: number, durationSec: number) => void;
  onEnded?: (durationSec: number) => void;
  /** Get a fresh signed link (e.g. after it expired). */
  onRetry?: () => void;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [time, setTime] = React.useState(startAt);
  const [duration, setDuration] = React.useState(0);
  const [captionsOn, setCaptionsOn] = React.useState(true);
  const [showTranscript, setShowTranscript] = React.useState(false);
  const [cues, setCues] = React.useState<Cue[]>([]);
  const lastReport = React.useRef(startAt);

  React.useEffect(() => {
    if (!captionsUrl) return;
    let alive = true;
    fetch(captionsUrl)
      .then((r) => (r.ok ? r.text() : ""))
      .then((t) => alive && setCues(parseVtt(t)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [captionsUrl]);

  React.useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    for (const track of Array.from(v.textTracks)) track.mode = captionsOn ? "showing" : "hidden";
  }, [captionsOn]);

  const report = React.useCallback(
    (sec: number) => {
      const d = videoRef.current?.duration;
      if (!onProgress || !d || !Number.isFinite(d)) return;
      lastReport.current = sec;
      onProgress(sec, d);
    },
    [onProgress],
  );

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };

  const seek = (sec: number) => {
    const v = videoRef.current;
    if (!v) return;
    const s = Math.max(0, Math.min(duration || v.duration || 0, sec));
    v.currentTime = s;
    setTime(s);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === " " || e.key === "k") {
      e.preventDefault();
      toggle();
    } else if (e.key === "ArrowRight") seek(time + 5);
    else if (e.key === "ArrowLeft") seek(time - 5);
    else if (e.key === "c" && captionsUrl) setCaptionsOn((c) => !c);
  };

  const currentCue = cues.find((c) => time >= c.start && time < c.end);
  const hasWords = cues.length > 0 || !!transcript;

  return (
    <div className="flex flex-col gap-4">
      <div
        className="relative overflow-hidden rounded-[2rem] bg-ink"
        role="region"
        aria-label={`Video: ${title}. Space to play or pause, arrow keys to skip${captionsUrl ? ", C for captions" : ""}.`}
        tabIndex={0}
        onKeyDown={onKey}
        onContextMenu={(e) => e.preventDefault()}
      >
        {failed ? (
          <div className="grid aspect-video w-full place-items-center bg-[#ecebff] p-6 text-center">
            <div>
              <p className="text-2xl font-bold text-ink">The video didn&apos;t load.</p>
              <p className="mt-1 text-lg text-slate">Check the internet, then try again.</p>
              {onRetry && (
                <button
                  onClick={() => {
                    setFailed(false);
                    onRetry();
                  }}
                  className="mt-5 inline-flex min-h-14 items-center gap-2 rounded-full bg-primary px-6 text-lg font-bold text-white"
                >
                  <RefreshCw className="size-5" aria-hidden /> Try again
                </button>
              )}
            </div>
          </div>
        ) : (
          <video
            ref={videoRef}
            className="aspect-video w-full bg-ink"
            src={src}
            playsInline
            preload="metadata"
            crossOrigin="anonymous"
            controlsList="nodownload noplaybackrate noremoteplayback"
            disablePictureInPicture
            disableRemotePlayback
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (Number.isFinite(v.duration)) setDuration(v.duration);
              if (startAt > 0 && startAt < v.duration - 1) v.currentTime = startAt;
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setTime(t);
              if (Math.abs(t - lastReport.current) >= REPORT_EVERY_SEC) report(t);
            }}
            onPlay={() => setPlaying(true)}
            onPause={(e) => {
              setPlaying(false);
              if (!e.currentTarget.ended) report(e.currentTarget.currentTime);
            }}
            onEnded={(e) => {
              setPlaying(false);
              lastReport.current = 0;
              onEnded?.(e.currentTarget.duration);
            }}
            onError={() => setFailed(true)}
            onClick={toggle}
          >
            {captionsUrl && <track kind="captions" src={captionsUrl} srcLang="en" label="English" default />}
          </video>
        )}
        {!playing && !failed && (
          <button
            onClick={toggle}
            aria-hidden
            tabIndex={-1}
            className="absolute left-1/2 top-1/2 grid size-24 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-primary shadow-[var(--shadow-float)] transition-transform hover:scale-105"
          >
            <Play className="ml-1 size-10 fill-current" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={toggle} disabled={failed} className="grid size-14 place-items-center rounded-full bg-primary text-white disabled:opacity-40" aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause className="size-6 fill-current" aria-hidden /> : <Play className="ml-0.5 size-6 fill-current" aria-hidden />}
        </button>
        <button onClick={() => seek(time - 10)} disabled={failed} className="grid size-14 place-items-center rounded-full bg-white text-ink shadow-[0_3px_0_0_#e3e2f1] disabled:opacity-40" aria-label="Back 10 seconds">
          <RotateCcw className="size-6" aria-hidden />
        </button>
        <div className="flex min-w-[12rem] flex-1 items-center gap-3">
          <label htmlFor="video-seek" className="sr-only">
            Video position
          </label>
          <input
            id="video-seek"
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            step={1}
            value={Math.floor(time)}
            disabled={failed || !duration}
            onChange={(e) => seek(Number(e.target.value))}
            aria-valuetext={`${formatDuration(time * 1000)} of ${formatDuration(duration * 1000)}`}
            className="h-3 w-full cursor-pointer accent-[var(--primary)]"
          />
          <span className="shrink-0 text-base font-semibold tabular text-slate">
            {formatDuration(time * 1000)} / {formatDuration(duration * 1000)}
          </span>
        </div>
        {captionsUrl && (
          <button
            onClick={() => setCaptionsOn((c) => !c)}
            aria-pressed={captionsOn}
            className={cn("flex min-h-14 items-center gap-2 rounded-full px-5 text-lg font-bold", captionsOn ? "bg-ink text-white" : "bg-white text-ink shadow-[0_3px_0_0_#e3e2f1]")}
          >
            <Captions className="size-6" aria-hidden /> Captions {captionsOn ? "on" : "off"}
          </button>
        )}
        {hasWords && (
          <button
            onClick={() => setShowTranscript((s) => !s)}
            aria-expanded={showTranscript}
            aria-controls="transcript"
            className={cn("flex min-h-14 items-center gap-2 rounded-full px-5 text-lg font-bold", showTranscript ? "bg-ink text-white" : "bg-white text-ink shadow-[0_3px_0_0_#e3e2f1]")}
          >
            <FileText className="size-6" aria-hidden /> Words
          </button>
        )}
      </div>

      {showTranscript && hasWords && (
        <div id="transcript" className="border-l-4 border-sky bg-white/70 px-5 py-4">
          <h3 className="text-lg font-bold">What the teacher says</h3>
          {cues.length > 0 ? (
            <ol className="mt-2 flex flex-col gap-1">
              {cues.map((c, i) => (
                <li key={i}>
                  <button
                    onClick={() => seek(c.start)}
                    className={cn("rounded-lg px-2 py-1 text-left text-lg", currentCue === c ? "bg-sun-soft font-semibold" : "hover:bg-[#f0f3fb]")}
                  >
                    <span className="mr-2 text-sm text-slate tabular">{formatDuration(c.start * 1000)}</span>
                    {c.text}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-lg leading-relaxed text-slate">{transcript}</p>
          )}
        </div>
      )}
    </div>
  );
}
