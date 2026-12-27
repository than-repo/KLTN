"use client";

import { Pause, Play } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type VideoHTMLAttributes,
} from "react";

import { formatVideoTime, LessonVideoControls } from "./lesson-video-controls";
import { LessonVideoHeader } from "./lesson-video-frame";
import { HlsQuality, isHlsSource } from "./hls-quality";
import { useLessonStream } from "./use-lesson-stream";
import styles from "./lesson-video.module.css";

type PlaybackEvents = Pick<
  VideoHTMLAttributes<HTMLVideoElement>,
  "onLoadedMetadata" | "onTimeUpdate" | "onPause" | "onSeeked" | "onEnded"
>;

type LessonVideoPlayerProps = PlaybackEvents & {
  crossOrigin?: "anonymous" | "use-credentials";
  src: string;
  title: string;
  videoRef: RefObject<HTMLVideoElement | null>;
};

function captionTracks(video: HTMLVideoElement) {
  return Array.from(video.textTracks).filter(
    ({ kind }) => kind === "captions" || kind === "subtitles",
  );
}

export function LessonVideoPlayer({
  crossOrigin,
  onEnded,
  onLoadedMetadata,
  onPause,
  onSeeked,
  onTimeUpdate,
  src: original,
  title,
  videoRef,
}: LessonVideoPlayerProps) {
  const frame = useRef<HTMLDivElement>(null);
  const { src, pending, poster, privateMedia } = useLessonStream(original);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [sound, setSound] = useState({ volume: 1, muted: false });
  const [resolution, setResolution] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [playbackError, setPlaybackError] = useState<string>();
  const [fullscreenError, setFullscreenError] = useState(false);
  const [captions, setCaptions] = useState<
    { label: string; active: boolean }[]
  >([]);
  const resume = position > 0 && position < duration;
  const PlaybackIcon = playing ? Pause : Play;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const syncFullscreen = () =>
      setFullscreen(document.fullscreenElement === frame.current);
    const syncMetadata = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
      setResolution(video.videoHeight);
    };
    const syncCaptions = () => {
      setCaptions(
        captionTracks(video).map((track, index) => ({
          label: track.label || track.language || `Caption ${index + 1}`,
          active: track.mode === "showing",
        })),
      );
    };

    document.addEventListener("fullscreenchange", syncFullscreen);
    video.addEventListener("durationchange", syncMetadata);
    video.addEventListener("loadedmetadata", syncMetadata);
    // A local video can load before a lazy preview dialog mounts.
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) syncMetadata();
    video.addEventListener("loadedmetadata", syncCaptions);
    video.textTracks.addEventListener("addtrack", syncCaptions);
    video.textTracks.addEventListener("removetrack", syncCaptions);
    video.textTracks.addEventListener("change", syncCaptions);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      video.removeEventListener("durationchange", syncMetadata);
      video.removeEventListener("loadedmetadata", syncMetadata);
      video.removeEventListener("loadedmetadata", syncCaptions);
      video.textTracks.removeEventListener("addtrack", syncCaptions);
      video.textTracks.removeEventListener("removetrack", syncCaptions);
      video.textTracks.removeEventListener("change", syncCaptions);
    };
  }, [videoRef]);

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video) return;
    if (!video.paused) {
      video.pause();
      return;
    }

    try {
      await video.play();
      setPlaybackError(undefined);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPlaybackError(
        "Could not start playback. Try again or open the original video.",
      );
    }
  }

  function seek(time: number) {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || !Number.isFinite(time))
      return;
    video.currentTime = Math.max(0, Math.min(time, video.duration));
    setPosition(video.currentTime);
  }

  function changeVolume(volume: number) {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = volume === 0;
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    if (video.volume === 0) {
      changeVolume(1);
      return;
    }
    video.muted = !video.muted;
  }

  function changeCaptions(selected: number) {
    const video = videoRef.current;
    if (!video) return;
    captionTracks(video).forEach((track, index) => {
      track.mode = index === selected ? "showing" : "disabled";
    });
  }

  async function toggleFullscreen() {
    const viewport = frame.current;
    const video = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    if (!viewport || !video) return;
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === viewport) {
        await document.exitFullscreen();
      } else if (document.fullscreenEnabled && viewport.requestFullscreen) {
        await viewport.requestFullscreen();
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      } else {
        setFullscreenError(true);
      }
    } catch {
      setFullscreenError(true);
    }
  }

  return (
    <section aria-label="Lesson video">
      <div className={styles.frame} data-playing={playing} ref={frame}>
        <LessonVideoHeader
          originalUrl={src}
          overlay
          resolution={resolution}
          title={title}
        />
        <div className={styles.viewport}>
          <video
            aria-label={title}
            className={styles.media}
            crossOrigin={crossOrigin}
            onEnded={(event) => {
              setPlaying(false);
              onEnded?.(event);
            }}
            onError={() =>
              setPlaybackError(
                "Could not load the video. Try again or open the original video.",
              )
            }
            onLoadedMetadata={(event) => {
              onLoadedMetadata?.(event);
              setPosition(event.currentTarget.currentTime);
              setPlaybackError(undefined);
            }}
            onPause={(event) => {
              setPlaying(false);
              onPause?.(event);
            }}
            onPlay={() => setPlaying(true)}
            onRateChange={({ currentTarget }) =>
              setRate(currentTarget.playbackRate)
            }
            onSeeked={onSeeked}
            onTimeUpdate={(event) => {
              setPosition(event.currentTarget.currentTime);
              onTimeUpdate?.(event);
            }}
            onVolumeChange={({ currentTarget }) =>
              setSound({
                volume: currentTarget.volume,
                muted: currentTarget.muted,
              })
            }
            playsInline
            preload="metadata"
            ref={videoRef}
            poster={poster}
            src={pending || isHlsSource(src) ? undefined : src}
            onResize={(event) => setResolution(event.currentTarget.videoHeight)}
          >
            Your browser does not support the video element.
          </video>
          <div className={styles.playOverlay}>
            <button
              aria-label={
                playing ? "Pause video" : resume ? "Resume video" : "Play video"
              }
              className={styles.centerPlay}
              onClick={togglePlayback}
              tabIndex={playing ? -1 : 0}
              type="button"
            >
              <PlaybackIcon
                aria-hidden="true"
                className={styles.playIcon}
                size={26}
              />
            </button>
            {resume && !playing && (
              <span className={styles.resumeTime}>
                Resume at {formatVideoTime(position)}
              </span>
            )}
          </div>
        </div>
        <LessonVideoControls
          captions={captions}
          duration={duration}
          fullscreen={fullscreen}
          muted={sound.muted || sound.volume === 0}
          onCaptionChange={changeCaptions}
          onFullscreen={toggleFullscreen}
          onMute={toggleMute}
          onRateChange={(nextRate) => {
            if (videoRef.current) videoRef.current.playbackRate = nextRate;
          }}
          onSeek={seek}
          onSkip={(seconds) => {
            if (videoRef.current) seek(videoRef.current.currentTime + seconds);
          }}
          onTogglePlayback={togglePlayback}
          onVolumeChange={changeVolume}
          playing={playing}
          position={position}
          rate={rate}
          volume={sound.volume}
        />
      </div>
      {isHlsSource(src) && (
        <HlsQuality key={src} src={src} videoRef={videoRef} authenticated={privateMedia} />
      )}
      {playbackError && (
        <p className={styles.message} role="alert">
          {playbackError}
        </p>
      )}
      {fullscreenError && (
        <p className={styles.message} role="status">
          Fullscreen is unavailable for this video.
        </p>
      )}
    </section>
  );
}
