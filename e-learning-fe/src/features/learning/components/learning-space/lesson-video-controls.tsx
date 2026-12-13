import {
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CSSProperties } from "react";

import styles from "./lesson-video.module.css";

const playbackRates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

type VideoControlsProps = {
  duration: number;
  fullscreen: boolean;
  muted: boolean;
  playing: boolean;
  position: number;
  rate: number;
  volume: number;
  captions: { label: string; active: boolean }[];
  onCaptionChange: (index: number) => void;
  onFullscreen: () => void;
  onMute: () => void;
  onRateChange: (rate: number) => void;
  onSeek: (time: number) => void;
  onSkip: (seconds: number) => void;
  onTogglePlayback: () => void;
  onVolumeChange: (volume: number) => void;
};

export function LessonVideoControls({
  captions,
  duration,
  fullscreen,
  muted,
  onCaptionChange,
  onFullscreen,
  onMute,
  onRateChange,
  onSeek,
  onSkip,
  onTogglePlayback,
  onVolumeChange,
  playing,
  position,
  rate,
  volume,
}: VideoControlsProps) {
  const PlaybackIcon = playing ? Pause : Play;
  const FullscreenIcon = fullscreen ? Minimize : Maximize;
  const VolumeIcon = muted ? VolumeX : Volume2;
  const played = duration ? Math.min((position / duration) * 100, 100) : 0;
  const playLabel = playing ? "Pause video" : "Play video";
  const fullscreenLabel = fullscreen ? "Exit fullscreen" : "Fullscreen";
  const volumeLabel = muted ? "Unmute video" : "Mute video";

  return (
    <div aria-label="Video controls" className={styles.controls} role="group">
      <input
        aria-label="Seek video"
        aria-valuetext={`${formatVideoTime(position)} of ${duration ? formatVideoTime(duration) : "unknown duration"}`}
        className={styles.scrubber}
        disabled={!duration}
        max={duration || 1}
        min={0}
        onChange={(event) => onSeek(event.currentTarget.valueAsNumber)}
        step={0.1}
        style={{ "--played": `${played}%` } as CSSProperties}
        type="range"
        value={Math.min(position, duration)}
      />
      <div className={styles.controlRow}>
        <div className={styles.controlGroup}>
          <button
            aria-label={playLabel}
            className={styles.control}
            onClick={onTogglePlayback}
            title={playLabel}
            type="button"
          >
            <PlaybackIcon
              aria-hidden="true"
              className={styles.playIcon}
              size={16}
            />
          </button>
          <button
            aria-label="Rewind 15 seconds"
            className={styles.control}
            disabled={!duration}
            onClick={() => onSkip(-15)}
            title="Rewind 15 seconds"
            type="button"
          >
            <RotateCcw aria-hidden="true" size={16} />
          </button>
          <button
            aria-label="Forward 15 seconds"
            className={styles.control}
            disabled={!duration}
            onClick={() => onSkip(15)}
            title="Forward 15 seconds"
            type="button"
          >
            <RotateCw aria-hidden="true" size={16} />
          </button>
          <span className={styles.time}>
            {formatVideoTime(position)}{" "}
            <span>/ {duration ? formatVideoTime(duration) : "–:–"}</span>
          </span>
        </div>
        <div className={styles.controlGroup}>
          <button
            aria-label={volumeLabel}
            className={styles.control}
            onClick={onMute}
            title={volumeLabel}
            type="button"
          >
            <VolumeIcon aria-hidden="true" size={16} />
          </button>
          <input
            aria-label="Volume"
            className={styles.volume}
            max={1}
            min={0}
            onChange={(event) =>
              onVolumeChange(event.currentTarget.valueAsNumber)
            }
            step={0.05}
            type="range"
            value={muted ? 0 : volume}
          />
          {captions.length > 0 && (
            <select
              aria-label="Captions"
              className={styles.setting}
              onChange={(event) =>
                onCaptionChange(Number(event.currentTarget.value))
              }
              title="Captions"
              value={captions.findIndex(({ active }) => active)}
            >
              <option value={-1}>CC off</option>
              {captions.map(({ label }, index) => (
                <option key={`${label}-${index}`} value={index}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Playback speed"
            className={styles.setting}
            onChange={(event) =>
              onRateChange(Number(event.currentTarget.value))
            }
            title="Playback speed"
            value={rate}
          >
            {playbackRates.map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>
          <button
            aria-label={fullscreenLabel}
            className={styles.control}
            onClick={onFullscreen}
            title={fullscreenLabel}
            type="button"
          >
            <FullscreenIcon aria-hidden="true" size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function formatVideoTime(seconds: number) {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const remainder = String(total % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}`
    : `${minutes}:${remainder}`;
}
