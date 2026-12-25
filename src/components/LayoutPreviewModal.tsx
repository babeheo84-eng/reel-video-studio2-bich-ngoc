import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BICH_NGOC_COLORS,
  FIXED_VIDEO_DURATION_SEC,
} from '../constants/overlayTheme';
import { OverlayLayoutConfig, ReelItem } from '../types/studio';
import { HoaMaiIcon, loadHoaMaiCanvasBitmap } from './HoaMaiIcon';
import { renderReelFrame } from '../utils/renderOverlayCanvas';

interface LayoutPreviewModalProps {
  reel: ReelItem | null;
  layout: OverlayLayoutConfig;
  isExporting: boolean;
  onClose: () => void;
  onConfirmExport: (reelId: string) => void;
}

function formatSec(sec: number): string {
  const clamped = Math.max(0, Math.min(FIXED_VIDEO_DURATION_SEC, sec));
  const whole = Math.floor(clamped);
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Full-resolution pre-export preview modal that ACTUALLY PLAYS video smoothly
 * across the fixed 12-second loop with exact bright-gold overlay, blur, dim, and vector Hoa Mai icons.
 */
export const LayoutPreviewModal: React.FC<LayoutPreviewModalProps> = ({
  reel,
  layout,
  isExporting,
  onClose,
  onConfirmExport,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const hoaMaiRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const virtualStartRef = useRef<number>(0);
  const virtualOffsetRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(0);

  const [showGuides, setShowGuides] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [assetsReadyTick, setAssetsReadyTick] = useState(0);

  // Close on Escape
  useEffect(() => {
    if (!reel) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [reel, onClose]);

  // Load fonts + Hoa Mai bitmap once when modal opens
  useEffect(() => {
    if (!reel) return;
    let active = true;
    Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      loadHoaMaiCanvasBitmap(),
    ]).then(([, bitmap]) => {
      if (!active) return;
      hoaMaiRef.current = bitmap;
      setAssetsReadyTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [reel?.id]);

  // Reset state when switching or opening reel
  useEffect(() => {
    if (!reel) return;
    setPlayheadSec(0);
    setIsPlaying(true);
    setIsMuted(true);
    virtualOffsetRef.current = 0;
    virtualStartRef.current = performance.now();
    lastVideoTimeRef.current = 0;

    if (reel.mediaType === 'image') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imgRef.current = img;
        setAssetsReadyTick((t) => t + 1);
      };
      img.src = reel.mediaUrl;
    } else {
      imgRef.current = null;
    }
  }, [reel?.id, reel?.mediaType, reel?.mediaUrl]);

  // Helper to draw current frame onto modal canvas
  const drawFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas || !reel) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let mediaSource: CanvasImageSource | null = null;
    let mediaWidth = 0;
    let mediaHeight = 0;

    if (
      reel.mediaType === 'video' &&
      videoRef.current &&
      videoRef.current.readyState >= 2
    ) {
      mediaSource = videoRef.current;
      mediaWidth = videoRef.current.videoWidth;
      mediaHeight = videoRef.current.videoHeight;
    } else if (
      reel.mediaType === 'image' &&
      imgRef.current &&
      imgRef.current.complete
    ) {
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
      drawSafeGuides: showGuides,
    });
  };

  // Auto-play video when ready
  useEffect(() => {
    if (!reel || reel.mediaType !== 'video') return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = isMuted;
    if (isPlaying) {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // If autoplay blocked by browser, switch UI cleanly to paused
          setIsPlaying(false);
        });
      }
    } else {
      video.pause();
    }
  }, [reel?.id, reel?.mediaType, isPlaying, isMuted, assetsReadyTick]);

  // Continuous 60fps Canvas playback loop synced to fixed 12s Reel duration
  useEffect(() => {
    if (!reel) return;
    drawFrame();

    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    virtualStartRef.current = performance.now();

    const loop = () => {
      const now = performance.now();
      const elapsedSec =
        virtualOffsetRef.current + (now - virtualStartRef.current) / 1000;
      const looped12s = elapsedSec % FIXED_VIDEO_DURATION_SEC;

      if (reel.mediaType === 'video' && videoRef.current) {
        const video = videoRef.current;
        const srcDur =
          Number.isFinite(video.duration) && video.duration > 0.2
            ? video.duration
            : FIXED_VIDEO_DURATION_SEC;

        // If elapsed 12s wraps around and source video is longer than 12s, restart video at 0s
        if (elapsedSec >= FIXED_VIDEO_DURATION_SEC) {
          virtualOffsetRef.current = 0;
          virtualStartRef.current = now;
          if (srcDur >= FIXED_VIDEO_DURATION_SEC) {
            video.currentTime = 0;
            video.play().catch(() => {});
          }
        } else if (srcDur < FIXED_VIDEO_DURATION_SEC && video.ended) {
          video.currentTime = 0;
          video.play().catch(() => {});
        }
        lastVideoTimeRef.current = looped12s;
      } else if (elapsedSec >= FIXED_VIDEO_DURATION_SEC) {
        virtualOffsetRef.current = 0;
        virtualStartRef.current = now;
      }

      setPlayheadSec(looped12s);
      drawFrame();
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reel, layout, showGuides, isPlaying, assetsReadyTick]);

  // Redraw immediately when guides toggle or settings update while paused
  useEffect(() => {
    if (!reel || isPlaying) return;
    drawFrame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGuides, layout, reel, assetsReadyTick]);

  if (!reel) return null;

  const handleTogglePlay = () => {
    if (isPlaying) {
      virtualOffsetRef.current = playheadSec;
      setIsPlaying(false);
    } else {
      virtualOffsetRef.current = playheadSec;
      virtualStartRef.current = performance.now();
      setIsPlaying(true);
    }
  };

  const handleScrub = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(FIXED_VIDEO_DURATION_SEC - 0.01, nextSec));
    setPlayheadSec(clamped);
    virtualOffsetRef.current = clamped;
    virtualStartRef.current = performance.now();

    if (reel.mediaType === 'video' && videoRef.current) {
      const video = videoRef.current;
      const srcDur =
        Number.isFinite(video.duration) && video.duration > 0.2
          ? video.duration
          : FIXED_VIDEO_DURATION_SEC;
      video.currentTime = clamped % srcDur;
    }
    requestAnimationFrame(drawFrame);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước video và bố cục chữ trước khi xuất"
      onClick={onClose}
    >
      {/* Live hidden video element feeding crisp real-time frames into the modal canvas */}
      {reel.mediaType === 'video' ? (
        <video
          ref={videoRef}
          src={reel.mediaUrl}
          playsInline
          loop
          muted={isMuted}
          preload="auto"
          className="hidden"
          onLoadedData={() => {
            setAssetsReadyTick((t) => t + 1);
            drawFrame();
          }}
          onSeeked={() => drawFrame()}
        />
      ) : null}

      <div
        className="relative w-full max-w-[940px] max-h-[92vh] rounded-2xl bg-[#1A1714] border border-[#302922] overflow-y-auto studio-scrollbar flex flex-col md:flex-row shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Always-visible pinned close button at top-right corner */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng xem trước"
          className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#12100E]/90 hover:bg-[#2E2721] text-[#FFF8E9] border border-[#F5BE30]/45 text-xs font-semibold shadow-lg transition-colors"
        >
          <span>Đóng</span>
          <X className="w-4 h-4 text-[#FFD24C]" />
        </button>

        {/* Left: Crisp Live-Playing 1080×1920 Preview Stage */}
        <div className="flex-1 bg-[#0D0B0A] flex flex-col items-center justify-center gap-3 p-4 pt-14 md:pt-5 md:p-5 min-h-[360px] md:min-h-[620px]">
          <div className="relative h-full max-h-[60vh] md:max-h-[68vh] aspect-[9/16] rounded-xl overflow-hidden border border-[#302922] shadow-2xl">
            <canvas
              ref={canvasRef}
              width={720}
              height={1280}
              onClick={handleTogglePlay}
              className="w-full h-full block cursor-pointer"
              aria-label={`Bản xem trước video ${reel.name}`}
            />
          </div>

          {/* Interactive 12-Second Playback Controls */}
          <div className="w-full max-w-[360px] flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#221E1A] hover:bg-[#2E2721] text-[#FFD24C] border border-[#302922] transition-colors shrink-0"
              aria-label={isPlaying ? 'Tạm dừng xem trước' : 'Phát xem trước'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={FIXED_VIDEO_DURATION_SEC}
              step={0.05}
              value={playheadSec}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="studio-slider flex-1"
              aria-label="Thanh tua xem trước 12 giây"
            />

            <span className="font-mono text-xs text-[#FFE07A] tabular-nums whitespace-nowrap shrink-0">
              {formatSec(playheadSec)} / 0:{FIXED_VIDEO_DURATION_SEC}
            </span>

            {reel.mediaType === 'video' ? (
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#1A1714] hover:bg-[#221E1A] text-[#B0A393] hover:text-[#FFF8E9] border border-[#302922] transition-colors shrink-0"
                aria-label={isMuted ? 'Bật âm thanh video' : 'Tắt âm thanh video'}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            ) : null}
          </div>
        </div>

        {/* Right: Inspection Summary & Export Confirmation */}
        <div className="w-full md:w-[320px] shrink-0 p-6 md:pt-14 flex flex-col justify-between gap-6 border-t md:border-t-0 md:border-l border-[#302922]">
          <div className="flex flex-col gap-5">
            <div className="pr-16 md:pr-0">
              <h2 className="font-display text-xl font-bold text-[#FFF8E9] leading-snug">
                Xem trước {reel.mediaType === 'video' ? 'video' : 'bố cục'}
              </h2>
              <p className="text-xs text-[#B0A393] mt-1 truncate max-w-[240px]">
                {reel.name}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuides((prev) => !prev)}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#2E2721] text-[#FFD84D] border border-[#302922] transition-colors"
            >
              {showGuides ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>
                {showGuides
                  ? 'Ẩn đường căn (xem như bản xuất)'
                  : 'Hiện vùng an toàn & đường giữa'}
              </span>
            </button>

            {/* Specification Summary */}
            <div className="flex flex-col gap-3 pt-2 border-t border-[#302922] text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Loại nền</span>
                <span className="text-[#FFF8E9]">
                  {reel.mediaType === 'video'
                    ? 'Video chuyển động (lặp 12s)'
                    : 'Ảnh tĩnh (xuất 12s)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Kích thước xuất</span>
                <span className="font-mono tabular-nums text-[#FFF8E9]">
                  1080 × 1920 (9:16)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Thời lượng cố định</span>
                <span className="font-mono tabular-nums font-semibold text-[#FFC42E]">
                  {FIXED_VIDEO_DURATION_SEC} giây
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#B0A393] shrink-0">Tên thương hiệu</span>
                <span
                  className="font-semibold truncate"
                  style={{ color: BICH_NGOC_COLORS.brand }}
                >
                  {reel.overlay.brandName.trim() || '(Chưa nhập)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Biểu tượng dòng</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#F5BE30]">
                  <HoaMaiIcon size={15} />
                  <span>{layout.blossomSizePx}px</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Phụ đề / Câu kết</span>
                <span className="font-mono text-[#FFD84D]">
                  {BICH_NGOC_COLORS.subtitle}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Căn chỉnh khối chữ</span>
                <span className="text-[#FFD84D] font-medium">
                  {layout.verticalAlign === 'center'
                    ? 'Chính giữa (ngang & dọc)'
                    : `Giữa ngang · ${layout.blockTopPercent}% từ trên`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B0A393]">Mờ / Sáng / Dịu tối</span>
                <span className="font-mono tabular-nums text-[#FFF8E9]">
                  {layout.bgBlurPx}px · {layout.bgBrightnessPercent}% · {layout.bgDimOpacity}%
                </span>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-[#B0A393]">
              {reel.mediaType === 'video'
                ? 'Đang phát video trực tiếp theo đúng vòng lặp 12 giây giống tệp MP4 xuất ra. Bấm vào video để phát hoặc tạm dừng.'
                : 'Nội dung này đang dùng ảnh tĩnh. Bạn có thể tải 1 video dùng chung ở mục Tạo hàng loạt để video chạy chuyển động.'}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onConfirmExport(reel.id)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#F5BE30] hover:bg-[#FFD24C] disabled:opacity-45 text-[#12100E] transition-colors"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {isExporting
                  ? `Đang xuất ${reel.exportProgress}%...`
                  : 'Xác nhận & Xuất MP4 (12s)'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full px-4 py-2 text-xs font-medium rounded-lg text-[#B0A393] hover:text-[#FFF8E9] hover:bg-[#221E1A] transition-colors"
            >
              Quay lại chỉnh sửa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
