import React, { useRef } from 'react';
import {
  Highlighter,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BICH_NGOC_COLORS,
  DEFAULT_LAYOUT_CONFIG,
  FIXED_VIDEO_DURATION_SEC,
} from '../constants/overlayTheme';
import {
  OverlayLayoutConfig,
  ReelItem,
  ReelOverlayContent,
} from '../types/studio';
import { HoaMaiIcon } from './HoaMaiIcon';
import {
  cleanOverlayLine,
  cleanPlainOverlayText,
  hasLegacyEmojiOrCheckmark,
} from '../utils/textSanitizer';

interface OverlayEditorPanelProps {
  reel: ReelItem;
  layout: OverlayLayoutConfig;
  onUpdateOverlay: (next: ReelOverlayContent) => void;
  onUpdateLayout: (next: OverlayLayoutConfig) => void;
  onUploadMedia: (file: File) => void;
  onSyncBrandToAll: (brandName: string) => void;
  onNotify: (msg: string) => void;
}

export const OverlayEditorPanel: React.FC<OverlayEditorPanelProps> = ({
  reel,
  layout,
  onUpdateOverlay,
  onUpdateLayout,
  onUploadMedia,
  onSyncBrandToAll,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const itemInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const hasAnyLegacySymbol =
    reel.overlay.items.some((item) => hasLegacyEmojiOrCheckmark(item)) ||
    hasLegacyEmojiOrCheckmark(reel.overlay.title) ||
    hasLegacyEmojiOrCheckmark(reel.overlay.subtitle) ||
    hasLegacyEmojiOrCheckmark(reel.overlay.closing);

  const handleBrandChange = (val: string) => {
    onUpdateOverlay({ ...reel.overlay, brandName: val });
  };

  const handleTitleChange = (val: string) => {
    onUpdateOverlay({ ...reel.overlay, title: val });
  };

  const handleSubtitleChange = (val: string) => {
    onUpdateOverlay({ ...reel.overlay, subtitle: val });
  };

  const handleClosingChange = (val: string) => {
    onUpdateOverlay({ ...reel.overlay, closing: val });
  };

  const handleItemChange = (index: number, val: string) => {
    const next = [...reel.overlay.items];
    next[index] = val;
    onUpdateOverlay({ ...reel.overlay, items: next });
  };

  const handleAddItem = () => {
    onUpdateOverlay({
      ...reel.overlay,
      items: [...reel.overlay.items, 'Điểm nhấn mới với **từ khóa** vàng sáng đậm'],
    });
  };

  const handleRemoveItem = (index: number) => {
    const next = reel.overlay.items.filter((_, idx) => idx !== index);
    onUpdateOverlay({ ...reel.overlay, items: next });
  };

  /** Wraps selected text in the list item input with **...** so it highlights in #FFD24C */
  const handleHighlightSelection = (index: number) => {
    const input = itemInputRefs.current[index];
    const currentText = reel.overlay.items[index] ?? '';
    if (!input) return;

    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    if (start === end) {
      onNotify('Hãy bôi đen cụm từ cần tô màu vàng sáng đậm #FFD24C.');
      return;
    }

    const selected = currentText.slice(start, end);
    const wrapped = `**${selected.replace(/^\*\*|\*\*$/g, '')}**`;
    const nextText =
      currentText.slice(0, start) + wrapped + currentText.slice(end);
    handleItemChange(index, nextText);
  };

  const handleSanitizeAll = () => {
    onUpdateOverlay({
      brandName: cleanPlainOverlayText(reel.overlay.brandName).trim(),
      title: cleanPlainOverlayText(reel.overlay.title).trim(),
      subtitle: cleanPlainOverlayText(reel.overlay.subtitle).trim(),
      items: reel.overlay.items
        .map((line) => cleanOverlayLine(line))
        .filter((line) => line.length > 0),
      closing: cleanPlainOverlayText(reel.overlay.closing).trim(),
    });
    onNotify('Đã loại bỏ dấu tích cũ / emoji và đồng bộ hoa mai 5 cánh #F5BE30.');
  };

  return (
    <div className="flex flex-col gap-6 h-full overflow-y-auto studio-scrollbar pr-1 pb-6">
      {/* Original Video Upload Section */}
      <section className="pb-5 border-b border-[#302922]">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#FFF8E9]">Video gốc</h2>
            <p className="text-xs text-[#B0A393] mt-0.5 truncate max-w-[260px]">
              {reel.name} · Giữ nguyên màu gốc
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#2E2721] text-[#FFF8E9] border border-[#302922] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-[#F5BE30]" />
            <span>Tải video lên</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onUploadMedia(file);
                e.currentTarget.value = '';
              }
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1 p-1 bg-[#1A1714] rounded-lg border border-[#302922]">
            <button
              type="button"
              onClick={() => onUpdateLayout({ ...layout, videoFit: 'cover' })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layout.videoFit === 'cover'
                  ? 'bg-[#2E2721] text-[#FFF8E9]'
                  : 'text-[#B0A393] hover:text-[#FFF8E9]'
              }`}
            >
              Lấp đầy 9:16
            </button>
            <button
              type="button"
              onClick={() => onUpdateLayout({ ...layout, videoFit: 'contain' })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layout.videoFit === 'contain'
                  ? 'bg-[#2E2721] text-[#FFF8E9]'
                  : 'text-[#B0A393] hover:text-[#FFF8E9]'
              }`}
            >
              Giữ nguyên khung
            </button>
          </div>

          <div className="text-xs text-[#B0A393] whitespace-nowrap">
            <span>Thời lượng cố định: </span>
            <span className="font-mono tabular-nums font-semibold text-[#FFC42E]">
              {FIXED_VIDEO_DURATION_SEC}s
            </span>
          </div>
        </div>
      </section>

      {/* Text Overlay Content */}
      <section className="flex flex-col gap-4 pb-5 border-b border-[#302922]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#FFF8E9]">
            Nội dung Text Overlay
          </h2>
          {hasAnyLegacySymbol ? (
            <button
              type="button"
              onClick={handleSanitizeAll}
              className="text-xs font-medium text-[#FFE07A] hover:text-[#FFF8E9] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Làm sạch dấu tích cũ
            </button>
          ) : (
            <span className="text-xs text-[#B0A393] whitespace-nowrap">
              Không nền sau chữ
            </span>
          )}
        </div>

        {/* Custom Brand Name — Bright Bold Gold #FFC42E */}
        <div className="flex flex-col gap-1.5 pb-3 border-b border-[#302922]/70">
          <div className="flex items-center justify-between text-xs gap-2">
            <label
              htmlFor="overlay-brand"
              className="font-semibold"
              style={{ color: BICH_NGOC_COLORS.brand }}
            >
              Tên thương hiệu (tự điền · vàng sáng đậm)
            </label>
            <span className="font-mono text-[11px] text-[#B0A393]">
              {BICH_NGOC_COLORS.brand}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="overlay-brand"
              type="text"
              value={reel.overlay.brandName}
              onChange={(e) => handleBrandChange(e.target.value)}
              placeholder="Ví dụ: BÍCH NGỌC, LAN ANH BEAUTY..."
              className="flex-1 min-w-0 px-3 py-2 text-sm font-bold tracking-wide rounded-lg bg-[#1A1714] border border-[#F5BE30]/45 text-[#FFC42E] placeholder:text-[#6E6357] focus:outline-none focus:border-[#FFC42E]"
            />
            <button
              type="button"
              onClick={() => onSyncBrandToAll(reel.overlay.brandName)}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#2E2721] text-[#FFE07A] border border-[#302922] transition-colors whitespace-nowrap shrink-0"
              title="Đồng bộ tên thương hiệu này sang mọi video trong hàng đợi"
            >
              Áp dụng tất cả
            </button>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-[#B0A393]">Vị trí tên thương hiệu</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#1A1714] rounded-md border border-[#302922]">
              <button
                type="button"
                onClick={() => onUpdateLayout({ ...layout, brandPosition: 'top' })}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  layout.brandPosition === 'top'
                    ? 'bg-[#2E2721] text-[#FFC42E]'
                    : 'text-[#B0A393] hover:text-[#FFF8E9]'
                }`}
              >
                Trên tiêu đề
              </button>
              <button
                type="button"
                onClick={() => onUpdateLayout({ ...layout, brandPosition: 'bottom' })}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  layout.brandPosition === 'bottom'
                    ? 'bg-[#2E2721] text-[#FFC42E]'
                    : 'text-[#B0A393] hover:text-[#FFF8E9]'
                }`}
              >
                Dưới câu kết
              </button>
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="overlay-title" className="font-medium text-[#FFF8E9]">
              Tiêu đề chính
            </label>
            <span className="font-mono text-[11px] text-[#B0A393]">
              {BICH_NGOC_COLORS.title}
            </span>
          </div>
          <textarea
            id="overlay-title"
            rows={2}
            value={reel.overlay.title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Nhập tiêu đề chính..."
            className="w-full px-3 py-2 text-sm rounded-lg bg-[#1A1714] border border-[#302922] text-[#FFF8E9] placeholder:text-[#6E6357] focus:outline-none focus:border-[#F5BE30] resize-none"
          />
        </div>

        {/* Subtitle */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="overlay-subtitle" className="font-semibold text-[#FFD84D]">
              Tiêu đề phụ (vàng sáng)
            </label>
            <span className="font-mono text-[11px] text-[#FFD84D]">
              {BICH_NGOC_COLORS.subtitle}
            </span>
          </div>
          <input
            id="overlay-subtitle"
            type="text"
            value={reel.overlay.subtitle}
            onChange={(e) => handleSubtitleChange(e.target.value)}
            placeholder="Nhập tiêu đề phụ màu vàng sáng..."
            className="w-full px-3 py-2 text-sm font-medium rounded-lg bg-[#1A1714] border border-[#302922] text-[#FFD84D] placeholder:text-[#6E6357] focus:outline-none focus:border-[#FFD84D]"
          />
        </div>

        {/* List items with uniform 5-petal Hoa Mai icon */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[#FFF9EF]">
                Danh sách nội dung (Hoa mai đồng nhất)
              </span>
              <span className="font-mono text-[11px] text-[#FFD24C]">
                {BICH_NGOC_COLORS.maiBlossom}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#B0A393]">
                Tô vàng từ khóa (#FFD24C):
              </span>
              <div className="flex items-center gap-0.5 p-0.5 bg-[#1A1714] rounded-md border border-[#302922]">
                {(
                  [
                    { id: 'auto', label: 'Tự nhận diện' },
                    { id: 'lead', label: 'Cụm đầu' },
                    { id: 'manual', label: 'Theo *...*' },
                    { id: 'none', label: 'Tắt' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdateLayout({ ...layout, keywordMode: opt.id })
                    }
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                      layout.keywordMode === opt.id
                        ? 'bg-[#2E2721] text-[#FFD24C]'
                        : 'text-[#B0A393] hover:text-[#FFF8E9]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-[#B0A393]">
              {layout.keywordMode === 'auto'
                ? 'Dán văn bản thường là tự tô vàng số liệu, cụm sau dấu ":" hoặc cụm từ chính — không cần gõ dấu *.'
                : layout.keywordMode === 'lead'
                ? 'Tự tô vàng 2–3 chữ đầu mỗi dòng (hoặc phần trước dấu ":").'
                : layout.keywordMode === 'manual'
                ? 'Chỉ tô vàng phần bọc trong *...* hoặc **...** (dấu * tự ẩn trên video).'
                : 'Hiển thị toàn bộ dòng nội dung màu trắng ngà #FFF9EF.'}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {reel.overlay.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div
                  className="w-8 h-9 flex items-center justify-center shrink-0"
                  title="Hoa mai 5 cánh vector #F5BE30"
                >
                  <HoaMaiIcon size={20} />
                </div>

                <input
                  ref={(el) => {
                    itemInputRefs.current[idx] = el;
                  }}
                  type="text"
                  value={item}
                  onChange={(e) => handleItemChange(idx, e.target.value)}
                  placeholder="Nội dung dòng (bọc **từ khóa** để tô vàng sáng đậm)"
                  className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg bg-[#1A1714] border border-[#302922] text-[#FFF9EF] placeholder:text-[#6E6357] focus:outline-none focus:border-[#F5BE30]"
                />

                <button
                  type="button"
                  onClick={() => handleHighlightSelection(idx)}
                  title="Đánh dấu cụm từ đang bôi đen màu vàng sáng đậm #FFD24C"
                  aria-label="Đánh dấu từ khóa vàng sáng đậm"
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#1A1714] hover:bg-[#2E2721] text-[#FFD24C] border border-[#302922] transition-colors shrink-0"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleRemoveItem(idx)}
                  aria-label={`Xóa dòng ${idx + 1}`}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#1A1714] hover:bg-[#3A2320] text-[#B0A393] hover:text-[#FCA5A5] border border-[#302922] transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAddItem}
            className="mt-1 self-start inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-[#FFE07A] hover:text-[#FFF8E9] hover:bg-[#221E1A] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm dòng hoa mai</span>
          </button>
        </div>

        {/* Closing line */}
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="overlay-closing" className="font-semibold text-[#FFD84D]">
              Câu kết (vàng sáng)
            </label>
            <span className="font-mono text-[11px] text-[#FFD84D]">
              {BICH_NGOC_COLORS.closing}
            </span>
          </div>
          <input
            id="overlay-closing"
            type="text"
            value={reel.overlay.closing}
            onChange={(e) => handleClosingChange(e.target.value)}
            placeholder="Nhập câu kết màu vàng sáng..."
            className="w-full px-3 py-2 text-sm font-medium rounded-lg bg-[#1A1714] border border-[#302922] text-[#FFD84D] placeholder:text-[#6E6357] focus:outline-none focus:border-[#FFD84D]"
          />
        </div>
      </section>

      {/* Uniform Layout Controls (Synced to Batch Mode) */}
      <section className="flex flex-col gap-4 pb-5 border-b border-[#302922]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#FFF8E9]">
              Bố cục đồng nhất (Biên tập & Hàng loạt)
            </h2>
            <p className="text-xs text-[#B0A393] mt-0.5">
              Giữ nguyên vị trí khối chữ và kích thước hoa mai trên mọi video 12s.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateLayout({
                ...DEFAULT_LAYOUT_CONFIG,
                showSafeGuides: layout.showSafeGuides,
                brandPosition: layout.brandPosition,
              })
            }
            className="inline-flex items-center gap-1.5 text-xs text-[#B0A393] hover:text-[#FFF8E9] transition-colors whitespace-nowrap shrink-0"
            title="Khôi phục thông số mặc định"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Mặc định</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-[#FFF9EF]">Căn dọc khối chữ trong khung 9:16</span>
              <div className="flex items-center gap-1 p-0.5 bg-[#1A1714] rounded-md border border-[#302922]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayout({ ...layout, verticalAlign: 'center' })
                  }
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    layout.verticalAlign === 'center'
                      ? 'bg-[#2E2721] text-[#FFD84D]'
                      : 'text-[#B0A393] hover:text-[#FFF8E9]'
                  }`}
                >
                  Chính giữa khung
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayout({ ...layout, verticalAlign: 'custom' })
                  }
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    layout.verticalAlign === 'custom'
                      ? 'bg-[#2E2721] text-[#FFD84D]'
                      : 'text-[#B0A393] hover:text-[#FFF8E9]'
                  }`}
                >
                  Tự chỉnh vị trí
                </button>
              </div>
            </div>

            {layout.verticalAlign === 'custom' ? (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="range"
                  min={10}
                  max={46}
                  step={1}
                  value={layout.blockTopPercent}
                  onChange={(e) =>
                    onUpdateLayout({
                      ...layout,
                      verticalAlign: 'custom',
                      blockTopPercent: Number(e.target.value),
                    })
                  }
                  className="studio-slider flex-1"
                />
                <span className="font-mono tabular-nums text-xs text-[#FFD84D] w-10 text-right">
                  {layout.blockTopPercent}%
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Cỡ hoa mai 5 cánh</span>
              <span className="font-mono tabular-nums text-[#F5BE30]">
                {layout.blossomSizePx}px
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={54}
              step={1}
              value={layout.blossomSizePx}
              onChange={(e) =>
                onUpdateLayout({ ...layout, blossomSizePx: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Tỷ lệ cỡ chữ</span>
              <span className="font-mono tabular-nums text-[#FFE07A]">
                {Math.round(layout.textScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.82}
              max={1.18}
              step={0.02}
              value={layout.textScale}
              onChange={(e) =>
                onUpdateLayout({ ...layout, textScale: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Độ dày viền chữ #30251D</span>
              <span className="font-mono tabular-nums text-[#FFD84D]">
                {layout.strokeWidthPx}px
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={11}
              step={0.5}
              value={layout.strokeWidthPx}
              onChange={(e) =>
                onUpdateLayout({ ...layout, strokeWidthPx: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Làm mờ nền nhẹ</span>
              <span className="font-mono tabular-nums text-[#FFD84D]">
                {layout.bgBlurPx}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={layout.bgBlurPx}
              onChange={(e) =>
                onUpdateLayout({ ...layout, bgBlurPx: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Độ sáng video / ảnh</span>
              <span className="font-mono tabular-nums text-[#FFD84D]">
                {layout.bgBrightnessPercent}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={140}
              step={2}
              value={layout.bgBrightnessPercent}
              onChange={(e) =>
                onUpdateLayout({
                  ...layout,
                  bgBrightnessPercent: Number(e.target.value),
                })
              }
              className="studio-slider w-full"
            />
          </div>

          <div className="flex flex-col gap-2 sm:col-span-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Phủ dịu tối nền ảnh / video</span>
              <span className="font-mono tabular-nums text-[#FFD84D]">
                {layout.bgDimOpacity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={55}
              step={2}
              value={layout.bgDimOpacity}
              onChange={(e) =>
                onUpdateLayout({ ...layout, bgDimOpacity: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </div>
        </div>
      </section>

      {/* Locked Palette Summary Strip */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#FFF8E9]">Bảng màu vàng sáng đậm cố định</span>
          <span className="text-[#B0A393]">Xuất MP4 12s</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm border border-white/15 shrink-0" style={{ backgroundColor: BICH_NGOC_COLORS.brand }} />
            <span className="text-[#B0A393] truncate">Thương hiệu</span>
            <span className="font-mono text-[11px] text-[#FFC42E] ml-auto">#FFC42E</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm border border-white/15 shrink-0" style={{ backgroundColor: BICH_NGOC_COLORS.keyword }} />
            <span className="text-[#B0A393] truncate">Từ khóa</span>
            <span className="font-mono text-[11px] text-[#FFD24C] ml-auto">#FFD24C</span>
          </div>
          <div className="flex items-center gap-2">
            <HoaMaiIcon size={14} />
            <span className="text-[#B0A393] truncate">Hoa mai</span>
            <span className="font-mono text-[11px] text-[#F5BE30] ml-auto">#F5BE30</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm border border-white/15 shrink-0" style={{ backgroundColor: BICH_NGOC_COLORS.subtitle }} />
            <span className="text-[#B0A393] truncate">Phụ / Kết</span>
            <span className="font-mono text-[11px] text-[#FFD84D] ml-auto">#FFD84D</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm border border-white/15 shrink-0" style={{ backgroundColor: BICH_NGOC_COLORS.title }} />
            <span className="text-[#B0A393] truncate">Tiêu đề</span>
            <span className="font-mono text-[11px] text-[#FFF8E9] ml-auto">#FFF8E9</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0" style={{ backgroundColor: BICH_NGOC_COLORS.stroke }} />
            <span className="text-[#B0A393] truncate">Viền chữ</span>
            <span className="font-mono text-[11px] text-[#B0A393] ml-auto">#30251D</span>
          </div>
        </div>
      </section>
    </div>
  );
};
