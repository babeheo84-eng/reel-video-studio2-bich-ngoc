import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { FIXED_VIDEO_DURATION_SEC } from '../constants/overlayTheme';
import { OverlayLayoutConfig, ReelItem } from '../types/studio';
import { loadHoaMaiCanvasBitmap } from './HoaMaiIcon';
import { renderReelFrame } from '../utils/renderOverlayCanvas';

interface ReelStageProps {
  reel: ReelItem;
  layout: OverlayLayoutConfig;
  onToggleSafeGuides: () => void;
  onOpenLayoutPreview: () => void;
}

function formatTime(sec: number): string {
  const safe = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  const mins = Math.floor(safe / 60);
  const rem = Math.floor(safe % 60);
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Interactive 9:16 live preview canvas rendering the untouched source video/image
 * and the exact vector Hoa Mai Text Overlay identical to exported MP4 frames.
 */
export const ReelStage: React.FC<ReelStageProps> = ({
  reel,
  layout,
  onToggleSafeGuides,
  onOpenLayoutPreview,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const hoaMaiRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [fontsReady, setFontsReady] = useState(false);
  const [mediaReadyTick, setMediaReadyTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(FIXED_VIDEO_DURATION_SEC);

  // Load fonts + single authoritative Hoa Mai SVG bitmap
  useEffect(() => {
    let active = true;
    Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      loadHoaMaiCanvasBitmap(),
    ]).then(([, bitmap]) => {
      if (!active) return;
      hoaMaiRef.current = bitmap;
      setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load image source when mediaType === 'image'
  useEffect(() => {
    if (reel.mediaType !== 'image') {
      imgRef.current = null;
      setIsPlaying(false);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setDuration(FIXED_VIDEO_DURATION_SEC);
      setCurrentTime(0);
      setMediaReadyTick((t) => t + 1);
    };
    img.src = reel.mediaUrl;
  }, [reel.mediaType, reel.mediaUrl]);

  // Reset playback state when switching video
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(FIXED_VIDEO_DURATION_SEC);
  }, [reel.id]);

  // Core draw function
  const drawCurrentFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let mediaSource: CanvasImageSource | null = null;
    let mediaWidth = 0;
    let mediaHeight = 0;

    if (reel.mediaType === 'video' && videoRef.current && videoRef.current.readyState >= 2) {
      mediaSource = videoRef.current;
      mediaWidth = videoRef.current.videoWidth;
      mediaHeight = videoRef.current.videoHeight;
    } else if (reel.mediaType === 'image' && imgRef.current && imgRef.current.complete) {
      mediaSource = imgRef.current;
      mediaWidth = imgRef.current.naturalWidth;
      mediaHeight = imgRef.current.naturalHeight;
    }

    renderReelFrame({
      ctx,
      width: canvas.width,
      height: canvas.height,
      mediaSource,
      mediaWidth,
      mediaHeight,
      overlay: reel.overlay,
      layout,
      hoaMaiBitmap: hoaMaiRef.current,
      drawSafeGuides: layout.showSafeGuides,
    });
  };

  // Redraw immediately on any state/overlay/layout change
  useEffect(() => {
    drawCurrentFrame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reel, layout, fontsReady, mediaReadyTick]);

  // Smooth animation loop while video is playing
  useEffect(() => {
    if (!isPlaying || reel.mediaType !== 'video') {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const loop = () => {
      const video = videoRef.current;
      if (video) {
        const srcDur =
          Number.isFinite(video.duration) && video.duration > 0.2
            ? video.duration
            : FIXED_VIDEO_DURATION_SEC;
        if (video.currentTime >= FIXED_VIDEO_DURATION_SEC) {
          video.currentTime = 0;
        } else if (srcDur < FIXED_VIDEO_DURATION_SEC && video.ended) {
          video.currentTime = 0;
          video.play().catch(() => {});
        }
        setCurrentTime(Math.min(FIXED_VIDEO_DURATION_SEC, video.currentTime));
      }
      drawCurrentFrame();
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, reel, layout, fontsReady]);

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video || reel.mediaType !== 'video') return;
    if (video.paused || video.ended) {
      if (video.ended || video.currentTime >= FIXED_VIDEO_DURATION_SEC) {
        video.currentTime = 0;
      }
      await video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleScrub = (val: number) => {
    const video = videoRef.current;
    setCurrentTime(val);
    if (video && reel.mediaType === 'video') {
      const srcDur =
        Number.isFinite(video.duration) && video.duration > 0.2
          ? video.duration
          : FIXED_VIDEO_DURATION_SEC;
      video.currentTime = val % srcDur;
      requestAnimationFrame(drawCurrentFrame);
    }
  };

  return (
    <div className="flex flex-col items-center w-full h-full justify-center gap-4">
      {/* Hidden source video element driving pixel-accurate untouched Canvas rendering */}
      {reel.mediaType === 'video' ? (
        <video
          ref={videoRef}
          src={reel.mediaUrl}
          playsInline
          loop
          muted={isMuted}
          preload="auto"
          className="hidden"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDuration(Math.min(FIXED_VIDEO_DURATION_SEC, v.duration || FIXED_VIDEO_DURATION_SEC));
            setMediaReadyTick((t) => t + 1);
          }}
          onLoadedData={() => setMediaReadyTick((t) => t + 1)}
          onSeeked={() => drawCurrentFrame()}
        />
      ) : null}

      {/* 9:16 Reel Preview Stage — exact ratio matching 1080×1920 MP4 output */}
      <div className="relative w-full max-w-[360px] lg:max-w-[390px] aspect-[9/16] rounded-xl overflow-hidden border border-[#302922] bg-[#0D0B0A] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={540}
          height={960}
          onClick={reel.mediaType === 'video' ? togglePlay : onOpenLayoutPreview}
          className="w-full h-full block cursor-pointer"
          aria-label={`Bản xem trước Reel ${reel.name}`}
        />
      </div>

      {/* Minimal Playback, Safe-Zone & Pre-Export Layout Preview Toolbar */}
      <div className="w-full max-w-[360px] lg:max-w-[390px] flex flex-col gap-2.5">
        {reel.mediaType === 'video' ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#221E1A] hover:bg-[#2E2721] text-[#FFF8E9] border border-[#302922] transition-colors shrink-0"
              aria-label={isPlaying ? 'Tạm dừng video' : 'Phát video'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <input
              type="range"
              min={0}
              max={Math.max(0.1, duration)}
              step={0.05}
              value={currentTime}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="studio-slider flex-1"
              aria-label="Thanh tua thời gian video"
            />

            <span className="font-mono text-xs text-[#B0A393] tabular-nums whitespace-nowrap shrink-0">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>

            <button
              type="button"
              onClick={toggleMute}
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#1A1714] hover:bg-[#221E1A] text-[#B0A393] hover:text-[#FFF8E9] border border-[#302922] transition-colors shrink-0"
              aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        ) : null}

        <div className="flex items-center justify-between text-xs text-[#B0A393] px-0.5">
          <div className="flex items-center gap-2 truncate">
            <span className="font-mono tabular-nums text-[#FFF8E9]/90">1080×1920</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFC42E]">12s cố định</span>
          </div>

          <button
            type="button"
            onClick={onToggleSafeGuides}
            className="flex items-center gap-1.5 text-xs text-[#FFE07A] hover:text-[#FFF8E9] transition-colors whitespace-nowrap shrink-0"
          >
            {layout.showSafeGuides ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span>{layout.showSafeGuides ? 'Ẩn đường căn' : 'Hiện đường căn'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenLayoutPreview}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#221E1A] hover:bg-[#2E2721] text-[#FFD24C] border border-[#F5BE30]/45 transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Xem trước bố cục chữ trước khi xuất</span>
        </button>
      </div>
    </div>
  );
};
