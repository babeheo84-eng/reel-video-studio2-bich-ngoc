import {
  BICH_NGOC_COLORS,
  REFERENCE_HEIGHT,
  REFERENCE_WIDTH,
} from '../constants/overlayTheme';
import {
  OverlayLayoutConfig,
  ReelOverlayContent,
} from '../types/studio';
import { drawHoaMaiFallbackPath2D } from '../components/HoaMaiIcon';
import {
  cleanOverlayLine,
  cleanPlainOverlayText,
  parseKeywordRuns,
  TextRun,
} from './textSanitizer';

export interface RenderReelOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  mediaSource: CanvasImageSource | null;
  mediaWidth: number;
  mediaHeight: number;
  overlay: ReelOverlayContent;
  layout: OverlayLayoutConfig;
  hoaMaiBitmap: HTMLCanvasElement | null;
  /** Safe guides are drawn ONLY in the interactive editor stage, NEVER on export */
  drawSafeGuides?: boolean;
}

interface StyledToken {
  text: string;
  isKeyword: boolean;
  isSpace: boolean;
}

function tokenizeRuns(runs: TextRun[]): StyledToken[] {
  const tokens: StyledToken[] = [];
  for (const run of runs) {
    const parts = run.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      tokens.push({
        text: part,
        isKeyword: run.isKeyword,
        isSpace: /^\s+$/.test(part),
      });
    }
  }
  return tokens;
}

/**
 * Wraps styled text runs across multiple lines while keeping keyword highlighting
 * (`#FFD24C` vs `#FFF9EF`) intact.
 */
function wrapStyledRuns(
  ctx: CanvasRenderingContext2D,
  runs: TextRun[],
  maxWidth: number
): StyledToken[][] {
  const tokens = tokenizeRuns(runs);
  const lines: StyledToken[][] = [];
  let currentLine: StyledToken[] = [];
  let currentWidth = 0;

  for (const token of tokens) {
    const tokenWidth = ctx.measureText(token.text).width;

    if (token.isSpace && currentLine.length === 0) {
      continue;
    }

    if (
      !token.isSpace &&
      currentLine.length > 0 &&
      currentWidth + tokenWidth > maxWidth
    ) {
      // Remove trailing whitespace on completed line
      while (
        currentLine.length > 0 &&
        currentLine[currentLine.length - 1].isSpace
      ) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [token];
      currentWidth = tokenWidth;
    } else {
      currentLine.push(token);
      currentWidth += tokenWidth;
    }
  }

  while (
    currentLine.length > 0 &&
    currentLine[currentLine.length - 1].isSpace
  ) {
    currentLine.pop();
  }
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Wraps plain multi-paragraph text respecting manual line breaks `\n`.
 */
function wrapPlainLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        result.push(current);
        current = words[i];
      }
    }
    result.push(current);
  }

  return result;
}

/**
 * Draws crisp outlined text with dark brown `#30251D` stroke and ZERO background box.
 */
function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fillColor: string,
  strokeWidth: number
): void {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = BICH_NGOC_COLORS.stroke;
  ctx.lineWidth = strokeWidth;
  ctx.strokeText(text, x, y);

  ctx.fillStyle = fillColor;
  ctx.fillText(text, x, y);
}

/**
 * Renders the untouched source video/image plus the exact REEL VIDEO STUDIO – BÍCH NGỌC
 * Text Overlay system. Zero filters, zero tint overlays, zero text background boxes,
 * zero large decorative flowers or branches.
 */
export function renderReelFrame({
  ctx,
  width,
  height,
  mediaSource,
  mediaWidth,
  mediaHeight,
  overlay,
  layout,
  hoaMaiBitmap,
  drawSafeGuides = false,
}: RenderReelOptions): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Original media — strictly untouched (no CSS filter, no dimming, no color shift)
  ctx.fillStyle = '#0D0B0A';
  ctx.fillRect(0, 0, width, height);

  // Scale relative to standard 1080×1920 vertical Reel coordinates
  const scale = width / REFERENCE_WIDTH;
  const textScale = layout.textScale;

  if (mediaSource && mediaWidth > 0 && mediaHeight > 0) {
    const srcRatio = mediaWidth / mediaHeight;
    const dstRatio = width / height;

    let drawW = width;
    let drawH = height;
    let drawX = 0;
    let drawY = 0;

    if (layout.videoFit === 'cover') {
      if (srcRatio > dstRatio) {
        drawH = height;
        drawW = height * srcRatio;
        drawX = (width - drawW) / 2;
      } else {
        drawW = width;
        drawH = width / srcRatio;
        drawY = (height - drawH) / 2;
      }
    } else {
      if (srcRatio > dstRatio) {
        drawW = width;
        drawH = width / srcRatio;
        drawY = (height - drawH) / 2;
      } else {
        drawH = height;
        drawW = height * srcRatio;
        drawX = (width - drawW) / 2;
      }
    }

    const blurPx = Math.max(0, (layout.bgBlurPx ?? 0) * scale);
    const brightness = Math.max(0.4, Math.min(1.6, (layout.bgBrightnessPercent ?? 100) / 100));
    const filterParts: string[] = [];
    if (blurPx > 0.1) {
      filterParts.push(`blur(${blurPx.toFixed(2)}px)`);
    }
    if (Math.abs(brightness - 1) > 0.01) {
      filterParts.push(`brightness(${brightness.toFixed(2)})`);
    }

    if (filterParts.length > 0) {
      // Bleed oversized draw slightly when blurring so soft blur never exposes dark edges
      const bleed = blurPx > 0.1 ? Math.ceil(blurPx * 2.2) : 0;
      ctx.save();
      ctx.filter = filterParts.join(' ');
      ctx.drawImage(
        mediaSource,
        drawX - bleed,
        drawY - bleed,
        drawW + bleed * 2,
        drawH + bleed * 2
      );
      ctx.restore();
    } else {
      ctx.drawImage(mediaSource, drawX, drawY, drawW, drawH);
    }

    // Optional soft uniform dark veil over background ONLY so bright gold text pops
    const dimAlpha = Math.max(0, Math.min(0.6, (layout.bgDimOpacity ?? 0) / 100));
    if (dimAlpha > 0.001) {
      ctx.fillStyle = `rgba(18, 14, 11, ${dimAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Keep consistent horizontal padding matching Reel safe zones
  const padX = 86 * scale;
  const contentMaxWidth = width - padX * 2;
  const centerX = width / 2;

  const brandFontSize = Math.round(38 * scale * textScale);
  const brandLineHeight = brandFontSize * 1.3;
  const titleFontSize = Math.round(62 * scale * textScale);
  const titleLineHeight = titleFontSize * 1.24;
  const subtitleFontSize = Math.round(36 * scale * textScale);
  const subtitleLineHeight = subtitleFontSize * 1.32;
  const bodyFontSize = Math.round(37 * scale * textScale);
  const bodyLineHeight = bodyFontSize * 1.38;
  const closingFontSize = Math.round(39 * scale * textScale);
  const closingLineHeight = closingFontSize * 1.34;

  // Uniform vector Hoa Mai icon size across ALL list lines & ALL videos
  const blossomSize = Math.round(layout.blossomSizePx * scale);
  const blossomGap = Math.round(20 * scale);
  const listTextMaxWidth = contentMaxWidth - blossomSize - blossomGap;

  // Dark brown `#30251D` stroke widths tuned proportionally for bright vivid gold pop
  const baseStroke = Math.max(1.8, layout.strokeWidthPx * scale);
  const brandStroke = baseStroke * 1.08;
  const titleStroke = baseStroke * 1.15;
  const subtitleStroke = baseStroke * 0.96;
  const bodyStroke = baseStroke * 0.98;
  const closingStroke = baseStroke * 0.98;

  // Clean text before drawing (guarantee zero green checkmarks / random emoji)
  const cleanBrand = cleanPlainOverlayText(overlay.brandName || '').trim();
  const cleanTitle = cleanPlainOverlayText(overlay.title).trim();
  const cleanSubtitle = cleanPlainOverlayText(overlay.subtitle).trim();
  const cleanItems = overlay.items
    .map((line) => cleanOverlayLine(line))
    .filter((line) => line.length > 0);
  const cleanClosing = cleanPlainOverlayText(overlay.closing).trim();

  // --- PASS 1: Measure every wrapped section so the ENTIRE block centers mathematically ---
  const upperBrand = cleanBrand ? cleanBrand.toUpperCase() : '';
  let brandLines: string[] = [];
  let brandBlockH = 0;
  if (upperBrand) {
    ctx.font = `700 ${brandFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    brandLines = wrapPlainLines(ctx, upperBrand, contentMaxWidth);
    brandBlockH = brandLines.length * brandLineHeight + 8 * scale;
  }

  let titleLines: string[] = [];
  if (cleanTitle) {
    ctx.font = `700 ${titleFontSize}px "Playfair Display", Georgia, serif`;
    titleLines = wrapPlainLines(ctx, cleanTitle, contentMaxWidth);
  }
  const titleBlockH = titleLines.length * titleLineHeight;

  let subLines: string[] = [];
  if (cleanSubtitle) {
    ctx.font = `700 ${subtitleFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    subLines = wrapPlainLines(ctx, cleanSubtitle, contentMaxWidth);
  }
  const subBlockH = subLines.length * subtitleLineHeight;

  const wrappedListItems: StyledToken[][][] = [];
  let maxItemTextWidth = 0;
  let totalListLines = 0;

  if (cleanItems.length > 0) {
    for (const rawItem of cleanItems) {
      const runs = parseKeywordRuns(rawItem, layout.keywordMode ?? 'auto');
      // Measure wrapping conservatively using bold keyword metrics
      ctx.font = `700 ${bodyFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const wrapped = wrapStyledRuns(ctx, runs, listTextMaxWidth);
      wrappedListItems.push(wrapped);
      totalListLines += wrapped.length;

      for (const lineTokens of wrapped) {
        let lw = 0;
        for (const tok of lineTokens) {
          ctx.font = `${tok.isKeyword ? '700' : '600'} ${bodyFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          lw += ctx.measureText(tok.text).width;
        }
        if (lw > maxItemTextWidth) maxItemTextWidth = lw;
      }
    }
  }
  const listItemGap = 30 * scale;
  const listBlockH =
    wrappedListItems.length > 0
      ? totalListLines * bodyLineHeight + (wrappedListItems.length - 1) * listItemGap
      : 0;

  let closingLines: string[] = [];
  if (cleanClosing) {
    ctx.font = `italic 700 ${closingFontSize}px "Playfair Display", Georgia, serif`;
    closingLines = wrapPlainLines(ctx, cleanClosing, contentMaxWidth);
  }
  const closingBlockH = closingLines.length * closingLineHeight;

  // Gaps between visible blocks
  const gapBrandTop = upperBrand && layout.brandPosition === 'top' ? 32 * scale : 0;
  const gapAfterTitle = titleLines.length > 0 && subLines.length > 0 ? 18 * scale : 0;
  const gapBeforeList =
    wrappedListItems.length > 0 && (titleLines.length > 0 || subLines.length > 0)
      ? 48 * scale
      : 0;
  const gapBeforeClosing =
    closingLines.length > 0 &&
    (wrappedListItems.length > 0 || titleLines.length > 0 || subLines.length > 0)
      ? 44 * scale
      : 0;
  const gapBrandBottom =
    upperBrand && layout.brandPosition === 'bottom' ? 36 * scale : 0;

  const totalBlockHeight =
    (layout.brandPosition === 'top' ? brandBlockH + gapBrandTop : 0) +
    titleBlockH +
    gapAfterTitle +
    subBlockH +
    gapBeforeList +
    listBlockH +
    gapBeforeClosing +
    closingBlockH +
    (layout.brandPosition === 'bottom' ? gapBrandBottom + brandBlockH : 0);

  const topSafe = (170 / REFERENCE_HEIGHT) * height;
  const bottomSafe = height - (220 / REFERENCE_HEIGHT) * height;
  const safeMidY = (topSafe + bottomSafe) / 2;

  let cursorY =
    layout.verticalAlign === 'custom'
      ? (layout.blockTopPercent / 100) * height
      : Math.max(topSafe, Math.round(safeMidY - totalBlockHeight / 2));

  // Crisp subtle drop shadow purely for optical separation over bright sunlight — NO box background
  ctx.shadowColor = 'rgba(30, 21, 14, 0.62)';
  ctx.shadowBlur = Math.max(2.5, 8 * scale);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, 2.5 * scale);

  const drawBrandLine = (yPos: number): number => {
    if (!upperBrand || brandLines.length === 0) return yPos;
    ctx.font = `700 ${brandFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let nextY = yPos;

    for (const line of brandLines) {
      drawOutlinedText(
        ctx,
        line,
        centerX,
        nextY,
        BICH_NGOC_COLORS.brand,
        brandStroke
      );
      nextY += brandLineHeight;
    }

    const firstLineW = Math.min(
      contentMaxWidth * 0.55,
      ctx.measureText(brandLines[0] || upperBrand).width * 0.68
    );
    ctx.save();
    ctx.fillStyle = BICH_NGOC_COLORS.brand;
    ctx.strokeStyle = BICH_NGOC_COLORS.stroke;
    ctx.lineWidth = Math.max(1, 2.2 * scale);
    const barH = Math.max(1.5, 4 * scale);
    const barX = centerX - firstLineW / 2;
    const barY = nextY - 2 * scale;
    ctx.beginPath();
    ctx.rect(barX, barY, firstLineW, barH);
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    return nextY + 8 * scale;
  };

  // --- PASS 2: Draw every section centered mathematically ---

  // 1. TÊN THƯƠNG HIỆU (tùy chọn trên tiêu đề) — vàng sáng đậm #FFC42E
  if (upperBrand && layout.brandPosition === 'top') {
    cursorY = drawBrandLine(cursorY) + gapBrandTop;
  }

  // 2. TIÊU ĐỀ CHÍNH — trắng kem #FFF8E9, viền nâu đậm #30251D
  if (titleLines.length > 0) {
    ctx.font = `700 ${titleFontSize}px "Playfair Display", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const line of titleLines) {
      drawOutlinedText(
        ctx,
        line,
        centerX,
        cursorY,
        BICH_NGOC_COLORS.title,
        titleStroke
      );
      cursorY += titleLineHeight;
    }
    cursorY += gapAfterTitle;
  }

  // 3. TIÊU ĐỀ PHỤ — vàng sáng #FFD84D, viền nâu đậm #30251D
  if (subLines.length > 0) {
    ctx.font = `700 ${subtitleFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const line of subLines) {
      drawOutlinedText(
        ctx,
        line,
        centerX,
        cursorY,
        BICH_NGOC_COLORS.subtitle,
        subtitleStroke
      );
      cursorY += subtitleLineHeight;
    }
  }

  cursorY += gapBeforeList;

  // 4. DANH SÁCH DÒNG — cả cụm danh sách căn GIỮA ngang, cột hoa mai thẳng hàng tuyệt đối
  if (wrappedListItems.length > 0) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const maxRowWidth = Math.min(
      contentMaxWidth,
      blossomSize + blossomGap + maxItemTextWidth
    );
    const listStartX = Math.max(padX, Math.round(centerX - maxRowWidth / 2));
    const textStartX = listStartX + blossomSize + blossomGap;

    for (let i = 0; i < wrappedListItems.length; i++) {
      const wrappedLines = wrappedListItems[i];
      const iconY = cursorY + (bodyLineHeight - blossomSize) * 0.42;

      ctx.save();
      ctx.shadowColor = 'rgba(30, 21, 14, 0.55)';
      ctx.shadowBlur = Math.max(2, 5.5 * scale);
      ctx.shadowOffsetY = Math.max(1, 2 * scale);
      if (hoaMaiBitmap) {
        ctx.drawImage(hoaMaiBitmap, listStartX, iconY, blossomSize, blossomSize);
      } else {
        drawHoaMaiFallbackPath2D(ctx, listStartX, iconY, blossomSize);
      }
      ctx.restore();

      for (const tokens of wrappedLines) {
        let tokenX = textStartX;
        for (const token of tokens) {
          const fill = token.isKeyword
            ? BICH_NGOC_COLORS.keyword
            : BICH_NGOC_COLORS.body;
          ctx.font = `${token.isKeyword ? '700' : '600'} ${bodyFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          drawOutlinedText(
            ctx,
            token.text,
            tokenX,
            cursorY,
            fill,
            bodyStroke
          );
          tokenX += ctx.measureText(token.text).width;
        }
        cursorY += bodyLineHeight;
      }

      if (i < wrappedListItems.length - 1) {
        cursorY += listItemGap;
      }
    }
  }

  cursorY += gapBeforeClosing;

  // 5. CÂU KẾT — vàng sáng #FFD84D, viền nâu đậm #30251D
  if (closingLines.length > 0) {
    ctx.font = `italic 700 ${closingFontSize}px "Playfair Display", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const line of closingLines) {
      drawOutlinedText(
        ctx,
        line,
        centerX,
        cursorY,
        BICH_NGOC_COLORS.closing,
        closingStroke
      );
      cursorY += closingLineHeight;
    }
  }

  // 6. TÊN THƯƠNG HIỆU (tùy chọn dưới câu kết) — vàng sáng đậm #FFC42E
  if (upperBrand && layout.brandPosition === 'bottom') {
    drawBrandLine(cursorY + gapBrandBottom);
  }

  // Clear shadow before optional editor safe guides
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Optional editor-only safe zone & center alignment guides (NEVER exported in MP4)
  if (drawSafeGuides) {
    ctx.save();
    const topSafe = (180 / REFERENCE_HEIGHT) * height;
    const bottomSafe = height - (260 / REFERENCE_HEIGHT) * height;

    // Outer Reels safe box
    ctx.strokeStyle = 'rgba(255, 210, 76, 0.72)';
    ctx.lineWidth = Math.max(1.2, 2.5 * scale);
    ctx.setLineDash([10 * scale, 8 * scale]);
    ctx.strokeRect(padX, topSafe, contentMaxWidth, bottomSafe - topSafe);

    // Subtle vertical centerline for layout verification
    ctx.strokeStyle = 'rgba(255, 224, 122, 0.35)';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.setLineDash([6 * scale, 10 * scale]);
    ctx.beginPath();
    ctx.moveTo(centerX, topSafe);
    ctx.lineTo(centerX, bottomSafe);
    ctx.stroke();

    // Small top & bottom edge label hints inside guide view only
    ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(22 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 224, 122, 0.9)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Vùng an toàn Reels 9:16', padX + 8 * scale, topSafe - 8 * scale);
    ctx.restore();
  }

  ctx.restore();
}
