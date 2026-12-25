import React from 'react';
import { BICH_NGOC_COLORS } from '../constants/overlayTheme';

/**
 * Single authoritative vector SVG definition for the 5-petal Hoa Mai icon
 * (REEL VIDEO STUDIO – BÍCH NGỌC).
 *
 * Used identically in:
 *  - Live React UI previews & specification reference
 *  - Canvas 2D real-time video stage
 *  - Batch preview thumbnails
 *  - Exported MP4 video frames (rasterized from this exact SVG markup)
 */
export function buildHoaMaiSvgMarkup(size = 48): string {
  const petals = [0, 72, 144, 216, 288]
    .map(
      (deg) =>
        `<path d="M24 20.6 C17.6 16.8, 15.2 7.4, 24 5.2 C32.8 7.4, 30.4 16.8, 24 20.6 Z" transform="rotate(${deg} 24 24)" />`
    )
    .join('');

  const stamens = [36, 108, 180, 252, 324]
    .map(
      (deg) =>
        `<g transform="rotate(${deg} 24 24)">
          <line x1="24" y1="21.4" x2="24" y2="16.2" stroke="${BICH_NGOC_COLORS.stroke}" stroke-width="1.35" stroke-linecap="round" />
          <circle cx="24" cy="15.3" r="1.35" fill="${BICH_NGOC_COLORS.title}" stroke="${BICH_NGOC_COLORS.stroke}" stroke-width="0.9" />
        </g>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none">
    <g fill="${BICH_NGOC_COLORS.maiBlossom}" stroke="${BICH_NGOC_COLORS.stroke}" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">
      ${petals}
    </g>
    ${stamens}
    <circle cx="24" cy="24" r="3.4" fill="${BICH_NGOC_COLORS.stroke}" />
    <circle cx="24" cy="24" r="1.65" fill="${BICH_NGOC_COLORS.title}" />
  </svg>`;
}

interface HoaMaiIconProps {
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Crisp 5-petal champagne gold apricot blossom (Hoa Mai) vector component.
 * Never relies on device emoji fonts.
 */
export const HoaMaiIcon: React.FC<HoaMaiIconProps> = ({
  size = 20,
  className = '',
  title,
}) => {
  const petalAngles = [0, 72, 144, 216, 288];
  const stamenAngles = [36, 108, 180, 252, 324];

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ flexShrink: 0 }}
    >
      {title ? <title>{title}</title> : null}
      <g
        fill={BICH_NGOC_COLORS.maiBlossom}
        stroke={BICH_NGOC_COLORS.stroke}
        strokeWidth="1.85"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {petalAngles.map((deg) => (
          <path
            key={deg}
            d="M24 20.6 C17.6 16.8, 15.2 7.4, 24 5.2 C32.8 7.4, 30.4 16.8, 24 20.6 Z"
            transform={`rotate(${deg} 24 24)`}
          />
        ))}
      </g>
      {stamenAngles.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 24 24)`}>
          <line
            x1="24"
            y1="21.4"
            x2="24"
            y2="16.2"
            stroke={BICH_NGOC_COLORS.stroke}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle
            cx="24"
            cy="15.3"
            r="1.35"
            fill={BICH_NGOC_COLORS.title}
            stroke={BICH_NGOC_COLORS.stroke}
            strokeWidth="0.9"
          />
        </g>
      ))}
      <circle cx="24" cy="24" r="3.4" fill={BICH_NGOC_COLORS.stroke} />
      <circle cx="24" cy="24" r="1.65" fill={BICH_NGOC_COLORS.title} />
    </svg>
  );
};

let cachedHoaMaiBitmap: HTMLCanvasElement | null = null;
let cachedPromise: Promise<HTMLCanvasElement> | null = null;

/**
 * Rasterizes the exact 5-petal Hoa Mai vector SVG into a high-DPI 192×192
 * offscreen canvas once and caches it for crisp zero-latency Canvas 2D & MP4 export.
 */
export function loadHoaMaiCanvasBitmap(): Promise<HTMLCanvasElement> {
  if (cachedHoaMaiBitmap) {
    return Promise.resolve(cachedHoaMaiBitmap);
  }
  if (cachedPromise) {
    return cachedPromise;
  }

  cachedPromise = new Promise<HTMLCanvasElement>((resolve, reject) => {
    const svgString = buildHoaMaiSvgMarkup(192);
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
    const img = new Image();

    img.onload = () => {
      const offscreen = document.createElement('canvas');
      offscreen.width = 192;
      offscreen.height = 192;
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        reject(new Error('Không thể khởi tạo bộ đệm vẽ biểu tượng hoa mai.'));
        return;
      }
      ctx.clearRect(0, 0, 192, 192);
      ctx.drawImage(img, 0, 0, 192, 192);
      cachedHoaMaiBitmap = offscreen;
      resolve(offscreen);
    };

    img.onerror = () => {
      // Fallback: draw identical vector paths directly via Canvas Path2D if SVG dataURL fails
      const offscreen = document.createElement('canvas');
      offscreen.width = 192;
      offscreen.height = 192;
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        reject(new Error('Không thể tạo biểu tượng hoa mai vector.'));
        return;
      }
      drawHoaMaiFallbackPath2D(ctx, 0, 0, 192);
      cachedHoaMaiBitmap = offscreen;
      resolve(offscreen);
    };

    img.src = dataUrl;
  });

  return cachedPromise;
}

/**
 * Pure Path2D fallback matching the exact 48×48 SVG geometry so export NEVER fails.
 */
export function drawHoaMaiFallbackPath2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  const s = size / 48;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const petalPath = new Path2D(
    'M24 20.6 C17.6 16.8, 15.2 7.4, 24 5.2 C32.8 7.4, 30.4 16.8, 24 20.6 Z'
  );

  ctx.fillStyle = BICH_NGOC_COLORS.maiBlossom;
  ctx.strokeStyle = BICH_NGOC_COLORS.stroke;
  ctx.lineWidth = 1.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const deg of [0, 72, 144, 216, 288]) {
    ctx.save();
    ctx.translate(24, 24);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.translate(-24, -24);
    ctx.fill(petalPath);
    ctx.stroke(petalPath);
    ctx.restore();
  }

  for (const deg of [36, 108, 180, 252, 324]) {
    ctx.save();
    ctx.translate(24, 24);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.translate(-24, -24);

    ctx.beginPath();
    ctx.moveTo(24, 21.4);
    ctx.lineTo(24, 16.2);
    ctx.strokeStyle = BICH_NGOC_COLORS.stroke;
    ctx.lineWidth = 1.35;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(24, 15.3, 1.35, 0, Math.PI * 2);
    ctx.fillStyle = BICH_NGOC_COLORS.title;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = BICH_NGOC_COLORS.stroke;
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(24, 24, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = BICH_NGOC_COLORS.stroke;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(24, 24, 1.65, 0, Math.PI * 2);
  ctx.fillStyle = BICH_NGOC_COLORS.title;
  ctx.fill();

  ctx.restore();
}
