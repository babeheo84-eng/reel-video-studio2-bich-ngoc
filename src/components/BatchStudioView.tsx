import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Film,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_BRAND_NAME,
  FIXED_VIDEO_DURATION_SEC,
} from '../constants/overlayTheme';
import {
  OverlayLayoutConfig,
  ReelItem,
  ReelOverlayContent,
  SharedBatchMedia,
} from '../types/studio';
import {
  parseBatchScriptsText,
  ParsedBatchScript,
  serializeReelsToScriptText,
} from '../utils/batchScriptParser';
import { HoaMaiIcon, loadHoaMaiCanvasBitmap } from './HoaMaiIcon';
import { renderReelFrame } from '../utils/renderOverlayCanvas';
import { triggerBlobDownload } from '../utils/exportVideoMp4';

interface BatchThumbnailCanvasProps {
  reel: ReelItem;
  layout: OverlayLayoutConfig;
}

const BatchThumbnailCanvas: React.FC<BatchThumbnailCanvasProps> = ({
  reel,
  layout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaElRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null);
  const mediaSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const hoaMaiRef = useRef<HTMLCanvasElement | null>(null);
  const [readyTick, setReadyTick] = useState(0);

  // Load Hoa Mai vector bitmap + fonts once
  useEffect(() => {
    let active = true;
    Promise.all([
      document.fonts?.ready ?? Promise.resolve(),
      loadHoaMaiCanvasBitmap(),
    ]).then(([, bitmap]) => {
      if (!active) return;
      hoaMaiRef.current = bitmap;
      setReadyTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load media element ONLY when mediaUrl or mediaType changes (never on slider drag!)
  useEffect(() => {
    let active = true;
    mediaElRef.current = null;
    mediaSizeRef.current = { w: 0, h: 0 };

    if (reel.mediaType === 'image') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!active) return;
        mediaElRef.current = img;
        mediaSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
        setReadyTick((t) => t + 1);
      };
      img.src = reel.mediaUrl;
    } else {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';

      const commitVideoFrame = () => {
        if (!active) return;
        mediaElRef.current = video;
        mediaSizeRef.current = {
          w: video.videoWidth || 360,
          h: video.videoHeight || 640,
        };
        setReadyTick((t) => t + 1);
      };

      video.onloadeddata = () => {
        if (video.duration && video.duration > 0.3) {
          video.currentTime = 0.15;
        } else {
          commitVideoFrame();
        }
      };
      video.onseeked = commitVideoFrame;
      video.src = reel.mediaUrl;
    }

    return () => {
      active = false;
    };
  }, [reel.mediaType, reel.mediaUrl]);

  // Instant 60fps Canvas redraw on any blur/brightness/dim/text/layout change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderReelFrame({
      ctx,
      width: 360,
      height: 640,
      mediaSource: mediaElRef.current,
      mediaWidth: mediaSizeRef.current.w,
      mediaHeight: mediaSizeRef.current.h,
      overlay: reel.overlay,
      layout,
      hoaMaiBitmap: hoaMaiRef.current,
      drawSafeGuides: false,
    });
  }, [reel.overlay, layout, readyTick]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={640}
      className="w-full h-full object-cover block"
      aria-label={`Xem trước hàng loạt ${reel.name}`}
    />
  );
};

export type BatchApplyMode = 'replace' | 'append';

interface BatchStudioViewProps {
  reels: ReelItem[];
  layout: OverlayLayoutConfig;
  sharedMedia: SharedBatchMedia | null;
  defaultBrandName: string;
  isBatchExporting: boolean;
  onUpdateLayout: (next: OverlayLayoutConfig) => void;
  onSetSharedMedia: (file: File) => void;
  onClearSharedMedia: () => void;
  onApplyReelMediaToAll: (id: string) => void;
  onSelectForEdit: (id: string) => void;
  onPreviewLayout: (id: string) => void;
  onAddFiles: (files: FileList) => void;
  onRemoveReel: (id: string) => void;
  onApplyParsedBatch: (
    scripts: ParsedBatchScript[],
    mode: BatchApplyMode
  ) => void;
  onExportSingle: (id: string) => void;
  onExportAll: () => void;
  onCancelBatch: () => void;
  onCleanAllLegacySymbols: () => void;
  onNotify: (message: string) => void;
}

const DEFAULT_BATCH_DRAFT = `Bí quyết giữ lớp nền mịn mượt
Dành cho những ngày thời tiết ẩm nóng
- Dưỡng ẩm **mỏng nhẹ** trước khi trang điểm
- Dùng bông ẩm tán **từng lớp mỏng**
- Phủ phấn nhẹ ở **vùng chữ T**
Lớp nền tự nhiên luôn là nét đẹp bền lâu
---
Thói quen tối giản buổi tối
Để cơ thể nghỉ ngơi sâu hơn
- Giảm ánh sáng **xanh** trước giờ ngủ
- Uống nước ấm và **thả lỏng vai gáy**
- Chuẩn bị trang phục cho **ngày hôm sau**
Ngủ ngon để đón ngày mới thật nhẹ nhàng`;

export const BatchStudioView: React.FC<BatchStudioViewProps> = ({
  reels,
  layout,
  sharedMedia,
  defaultBrandName,
  isBatchExporting,
  onUpdateLayout,
  onSetSharedMedia,
  onClearSharedMedia,
  onApplyReelMediaToAll,
  onSelectForEdit,
  onPreviewLayout,
  onAddFiles,
  onRemoveReel,
  onApplyParsedBatch,
  onExportSingle,
  onExportAll,
  onCancelBatch,
  onCleanAllLegacySymbols,
  onNotify,
}) => {
  const multiFileRef = useRef<HTMLInputElement | null>(null);
  const sharedFileRef = useRef<HTMLInputElement | null>(null);
  const txtImportRef = useRef<HTMLInputElement | null>(null);
  const scriptTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [showImportDrawer, setShowImportDrawer] = useState(true);
  const [editorMode, setEditorMode] = useState<'raw' | 'cards'>('raw');
  const [scriptDraft, setScriptDraft] = useState<string>(() =>
    reels.length > 0 ? serializeReelsToScriptText(reels) : DEFAULT_BATCH_DRAFT
  );
  const [editableParsed, setEditableParsed] = useState<ParsedBatchScript[]>([]);

  const effectiveBrand = defaultBrandName || DEFAULT_BRAND_NAME;

  const liveParsedFromRaw = useMemo(
    () => parseBatchScriptsText(scriptDraft, effectiveBrand),
    [scriptDraft, effectiveBrand]
  );

  // Keep editable card list synced whenever user switches from Raw Text -> Card Editor
  const switchToCardsMode = () => {
    setEditableParsed(
      liveParsedFromRaw.map((entry) => ({
        name: entry.name,
        overlay: {
          ...entry.overlay,
          items: [...entry.overlay.items],
        },
      }))
    );
    setEditorMode('cards');
  };

  // Sync changes from Card Editor back to Raw Text when switching back
  const switchToRawMode = () => {
    const serialized = editableParsed
      .map((entry) => {
        const lines: string[] = [];
        if (entry.name) lines.push(`Tên: ${entry.name}`);
        if (entry.overlay.title.trim()) {
          lines.push(entry.overlay.title.replace(/\n+/g, ' ').trim());
        }
        if (entry.overlay.subtitle.trim()) lines.push(entry.overlay.subtitle.trim());
        for (const item of entry.overlay.items) {
          if (item.trim()) lines.push(`- ${item.trim()}`);
        }
        if (entry.overlay.closing.trim()) lines.push(entry.overlay.closing.trim());
        return lines.join('\n');
      })
      .filter(Boolean)
      .join('\n---\n');
    setScriptDraft(serialized);
    setEditorMode('raw');
  };

  const activeScripts =
    editorMode === 'cards' ? editableParsed : liveParsedFromRaw;

  const handleLoadExistingIntoEditor = () => {
    const serialized = serializeReelsToScriptText(reels);
    setScriptDraft(serialized);
    if (editorMode === 'cards') {
      setEditableParsed(parseBatchScriptsText(serialized, effectiveBrand));
    }
    onNotify(`Đã nạp ${reels.length} nội dung hiện tại vào khung soạn để sửa.`);
  };

  const handleClearEditor = () => {
    setScriptDraft('');
    setEditableParsed([]);
    requestAnimationFrame(() => scriptTextareaRef.current?.focus());
  };

  const handleInsertSeparator = () => {
    const el = scriptTextareaRef.current;
    if (!el) {
      setScriptDraft((prev) => `${prev.trimEnd()}\n---\n`);
      return;
    }
    const start = el.selectionStart ?? scriptDraft.length;
    const end = el.selectionEnd ?? scriptDraft.length;
    const insert = '\n---\n';
    const next = scriptDraft.slice(0, start) + insert + scriptDraft.slice(end);
    setScriptDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + insert.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleImportTxtFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        onNotify('Tệp văn bản trống.');
        return;
      }
      setScriptDraft(content);
      setEditorMode('raw');
      const count = parseBatchScriptsText(content, effectiveBrand).length;
      onNotify(`Đã nạp tệp "${file.name}" (${count} kịch bản).`);
    };
    reader.onerror = () => onNotify('Không thể đọc tệp văn bản.');
    reader.readAsText(file, 'utf-8');
  };

  const handleUpdateParsedItem = (
    index: number,
    nextOverlay: ReelOverlayContent
  ) => {
    setEditableParsed((prev) =>
      prev.map((entry, idx) =>
        idx === index ? { ...entry, overlay: nextOverlay } : entry
      )
    );
  };

  const handleAddEmptyParsedCard = () => {
    setEditableParsed((prev) => [
      ...prev,
      {
        overlay: {
          brandName: effectiveBrand,
          title: 'Tiêu đề nội dung mới',
          subtitle: 'Mô tả ngắn màu vàng sáng',
          items: [
            'Ý chính thứ nhất với **từ khóa** nổi bật',
            'Ý chính thứ hai ngắn gọn dễ đọc',
          ],
          closing: 'Câu kết màu vàng sáng',
        },
      },
    ]);
  };

  const handleRemoveParsedCard = (index: number) => {
    setEditableParsed((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleApply = (mode: BatchApplyMode) => {
    if (activeScripts.length === 0) {
      onNotify('Chưa có kịch bản hợp lệ nào để đưa vào hàng đợi.');
      return;
    }
    onApplyParsedBatch(activeScripts, mode);
    if (mode === 'replace') {
      // Keep editor synced after replacing
      const serialized = activeScripts
        .map((entry) => {
          const lines: string[] = [];
          if (entry.name) lines.push(`Tên: ${entry.name}`);
          if (entry.overlay.title.trim()) {
            lines.push(entry.overlay.title.replace(/\n+/g, ' ').trim());
          }
          if (entry.overlay.subtitle.trim()) lines.push(entry.overlay.subtitle.trim());
          for (const item of entry.overlay.items) {
            if (item.trim()) lines.push(`- ${item.trim()}`);
          }
          if (entry.overlay.closing.trim()) lines.push(entry.overlay.closing.trim());
          return lines.join('\n');
        })
        .filter(Boolean)
        .join('\n---\n');
      setScriptDraft(serialized);
    }
  };

  const doneCount = reels.filter((r) => r.exportStatus === 'done').length;

  return (
    <div className="flex flex-col gap-6 w-full max-w-[1320px] mx-auto px-6 py-6">
      {/* Batch Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#302922]">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#FFF8E9] tracking-tight">
            Tạo video hàng loạt
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#B0A393] mt-1.5">
            <span className="tabular-nums">{reels.length} video trong hàng đợi</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FFC42E]">
              {FIXED_VIDEO_DURATION_SEC}s cố định
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 text-[#F5BE30]">
              <HoaMaiIcon size={13} />
              <span className="tabular-nums">Hoa mai {layout.blossomSizePx}px đồng nhất</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Không nền sau chữ</span>
            {doneCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFD84D] tabular-nums">
                  Đã xuất {doneCount}/{reels.length}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCleanAllLegacySymbols}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1A1714] hover:bg-[#221E1A] text-[#FFD84D] border border-[#302922] transition-colors whitespace-nowrap shrink-0"
          >
            Làm sạch emoji cũ
          </button>

          <button
            type="button"
            onClick={() => setShowImportDrawer((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showImportDrawer
                ? 'bg-[#2E2721] text-[#FFD84D] border-[#F5BE30]/55'
                : 'bg-[#1A1714] hover:bg-[#221E1A] text-[#FFF8E9] border-[#302922]'
            }`}
          >
            <FilePlus2 className="w-3.5 h-3.5 text-[#F5BE30]" />
            <span>{showImportDrawer ? 'Ẩn ô nhập kịch bản' : 'Mở ô nhập kịch bản'}</span>
          </button>

          <button
            type="button"
            onClick={() => multiFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#2E2721] text-[#FFF8E9] border border-[#302922] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-[#F5BE30]" />
            <span>Thêm nhiều video</span>
          </button>
          <input
            ref={multiFileRef}
            type="file"
            multiple
            accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddFiles(e.target.files);
                e.currentTarget.value = '';
              }
            }}
          />

          {isBatchExporting ? (
            <button
              type="button"
              onClick={onCancelBatch}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#3A2320] hover:bg-[#4B2C28] text-[#FCA5A5] border border-[#5A322C] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Dừng xuất</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={reels.length === 0}
              onClick={onExportAll}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#F5BE30] hover:bg-[#FFD24C] disabled:opacity-40 text-[#12100E] transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Xuất tất cả MP4 (12s)</span>
            </button>
          )}
        </div>
      </div>

      {/* Shared Single Video / Image Background + Instant Blur/Brightness/Dim Controls */}
      <section className="p-4 sm:p-5 rounded-xl bg-[#1A1714] border border-[#302922] flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Film className="w-4 h-4 text-[#F5BE30] shrink-0" />
              <h2 className="text-sm font-semibold text-[#FFF8E9]">
                Dùng 1 video / ảnh nền chung xuyên suốt cho tất cả nội dung
              </h2>
            </div>
            {sharedMedia ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#B0A393] pl-6">
                <span className="text-[#FFD24C] font-medium truncate max-w-[280px]">
                  {sharedMedia.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {sharedMedia.mediaType === 'video' ? 'Video chuyển động' : 'Ảnh tĩnh'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Đang áp dụng cho toàn bộ {reels.length} nội dung
                </span>
              </div>
            ) : (
              <p className="text-xs text-[#B0A393] pl-6">
                Chọn 1 video MP4/MOV (hoặc ảnh) để dùng làm nền chung cho mọi kịch bản hàng loạt — kể cả kịch bản nhập thêm sau này.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pl-6 lg:pl-0">
            <button
              type="button"
              disabled={isBatchExporting}
              onClick={() => sharedFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#221E1A] hover:bg-[#2E2721] disabled:opacity-40 text-[#FFD24C] border border-[#F5BE30]/45 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{sharedMedia ? 'Đổi nền chung' : 'Chọn 1 video dùng chung'}</span>
            </button>
            <input
              ref={sharedFileRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onSetSharedMedia(file);
                  e.currentTarget.value = '';
                }
              }}
            />

            {sharedMedia ? (
              <button
                type="button"
                disabled={isBatchExporting}
                onClick={onClearSharedMedia}
                title="Ngừng tự động áp dụng nền chung cho kịch bản mới"
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-[#B0A393] hover:text-[#FFF8E9] hover:bg-[#221E1A] rounded-lg border border-[#302922] transition-colors whitespace-nowrap shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Tắt khóa nền</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Dedicated Blur, Brightness & Dim Row for Batch Video */}
        <div className="pt-4 border-t border-[#302922] grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4 items-center">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Làm mờ video / ảnh</span>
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
              aria-label="Chỉnh độ mờ video hàng loạt"
            />
          </div>

          <div className="flex flex-col gap-1.5">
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
              aria-label="Chỉnh độ sáng tối video hàng loạt"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF9EF]">Phủ dịu tối nền</span>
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
                onUpdateLayout({
                  ...layout,
                  bgDimOpacity: Number(e.target.value),
                })
              }
              className="studio-slider w-full"
              aria-label="Chỉnh lớp phủ tối nền video hàng loạt"
            />
          </div>

          <div className="flex items-center sm:col-span-3 lg:col-span-1 lg:justify-end">
            <button
              type="button"
              onClick={() =>
                onUpdateLayout({
                  ...layout,
                  bgBlurPx: 3,
                  bgBrightnessPercent: 100,
                  bgDimOpacity: 18,
                })
              }
              className="text-xs text-[#B0A393] hover:text-[#FFD84D] underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              Khôi phục độ mờ / sáng mặc định
            </button>
          </div>
        </div>
      </section>

      {/* Full Bulk Script Editor & Importer */}
      {showImportDrawer ? (
        <section className="p-5 rounded-xl bg-[#1A1714] border border-[#302922] flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#FFF8E9]">
                Soạn & nhập hàng loạt nội dung kịch bản
              </h2>
              <p className="text-xs text-[#B0A393] mt-0.5 leading-relaxed">
                Ngăn cách mỗi video bằng dòng <code className="font-mono text-[#F5BE30]">---</code>. Dán thẳng chữ thường — hệ thống tự nhận diện và tô vàng từ khóa mà không cần gõ dấu <code className="font-mono text-[#FFD24C]">*</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
              {/* Quick Keyword Highlight Mode Switch */}
              <div className="flex items-center gap-0.5 p-1 bg-[#12100E] rounded-lg border border-[#302922]">
                {(
                  [
                    { id: 'auto', label: 'Tự tô vàng' },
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
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      layout.keywordMode === opt.id
                        ? 'bg-[#2E2721] text-[#FFD24C]'
                        : 'text-[#B0A393] hover:text-[#FFF8E9]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Mode Switch: Raw Bulk Text vs Per-Script Card Editor */}
              <div className="flex items-center gap-1 p-1 bg-[#12100E] rounded-lg border border-[#302922]">
                <button
                  type="button"
                  onClick={switchToRawMode}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    editorMode === 'raw'
                      ? 'bg-[#2E2721] text-[#FFD84D]'
                      : 'text-[#B0A393] hover:text-[#FFF8E9]'
                  }`}
                >
                  Dán / Soạn văn bản
                </button>
                <button
                  type="button"
                  onClick={switchToCardsMode}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    editorMode === 'cards'
                      ? 'bg-[#2E2721] text-[#FFD84D]'
                      : 'text-[#B0A393] hover:text-[#FFF8E9]'
                  }`}
                >
                  Sửa từng bài ({activeScripts.length})
                </button>
              </div>
            </div>
          </div>

          {/* Utility Buttons Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleLoadExistingIntoEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#221E1A] hover:bg-[#2E2721] text-[#FFF8E9] border border-[#302922] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#F5BE30]" />
              <span>Nạp {reels.length} nội dung đang có để sửa</span>
            </button>

            <button
              type="button"
              onClick={() => txtImportRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#221E1A] hover:bg-[#2E2721] text-[#FFF8E9] border border-[#302922] transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#F5BE30]" />
              <span>Nhập từ tệp .txt</span>
            </button>
            <input
              ref={txtImportRef}
              type="file"
              accept=".txt,text/plain,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleImportTxtFile(file);
                  e.currentTarget.value = '';
                }
              }}
            />

            {editorMode === 'raw' ? (
              <button
                type="button"
                onClick={handleInsertSeparator}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#221E1A] hover:bg-[#2E2721] text-[#FFD84D] border border-[#302922] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Chèn dấu tách ---</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAddEmptyParsedCard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#221E1A] hover:bg-[#2E2721] text-[#FFD84D] border border-[#302922] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm 1 kịch bản mới</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClearEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[#B0A393] hover:text-[#FCA5A5] hover:bg-[#2E201E] transition-colors whitespace-nowrap ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa trắng để dán mới</span>
            </button>
          </div>

          {/* Raw Editable Textarea */}
          {editorMode === 'raw' ? (
            <textarea
              ref={scriptTextareaRef}
              rows={11}
              value={scriptDraft}
              onChange={(e) => setScriptDraft(e.target.value)}
              placeholder={`Dán hoặc gõ hàng loạt kịch bản tại đây...\n\nTiêu đề video 1\nTiêu đề phụ video 1\n- Ý thứ nhất có **từ khóa**\n- Ý thứ hai ngắn gọn\nCâu kết video 1\n---\nTiêu đề video 2\nTiêu đề phụ video 2\n- Ý thứ nhất\n- Ý thứ hai\nCâu kết video 2`}
              className="w-full p-4 text-sm leading-relaxed rounded-lg bg-[#12100E] border border-[#302922] text-[#FFF9EF] placeholder:text-[#6E6357] focus:outline-none focus:border-[#F5BE30] resize-y studio-scrollbar"
            />
          ) : (
            /* Structured Per-Script Editable List */
            <div className="flex flex-col gap-3 max-h-[460px] overflow-y-auto studio-scrollbar pr-1">
              {editableParsed.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#B0A393]">
                  Chưa có kịch bản nào. Bấm &ldquo;Thêm 1 kịch bản mới&rdquo; hoặc quay lại ô dán văn bản.
                </p>
              ) : (
                editableParsed.map((entry, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-[#12100E] border border-[#302922] flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#FFC42E] tabular-nums">
                        Kịch bản #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveParsedCard(idx)}
                        className="text-[#B0A393] hover:text-[#FCA5A5] transition-colors inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={entry.overlay.title}
                        onChange={(e) =>
                          handleUpdateParsedItem(idx, {
                            ...entry.overlay,
                            title: e.target.value,
                          })
                        }
                        placeholder="Tiêu đề chính..."
                        className="w-full px-3 py-2 text-sm font-medium rounded-md bg-[#1A1714] border border-[#302922] text-[#FFF8E9] focus:outline-none focus:border-[#F5BE30]"
                      />
                      <input
                        type="text"
                        value={entry.overlay.subtitle}
                        onChange={(e) =>
                          handleUpdateParsedItem(idx, {
                            ...entry.overlay,
                            subtitle: e.target.value,
                          })
                        }
                        placeholder="Tiêu đề phụ (vàng sáng)..."
                        className="w-full px-3 py-2 text-sm rounded-md bg-[#1A1714] border border-[#302922] text-[#FFD84D] focus:outline-none focus:border-[#FFD84D]"
                      />
                    </div>

                    <textarea
                      rows={Math.max(2, entry.overlay.items.length)}
                      value={entry.overlay.items.join('\n')}
                      onChange={(e) =>
                        handleUpdateParsedItem(idx, {
                          ...entry.overlay,
                          items: e.target.value.split('\n'),
                        })
                      }
                      placeholder="Mỗi dòng là 1 ý hoa mai (dùng **từ khóa** để tô vàng sáng đậm)..."
                      className="w-full px-3 py-2 text-xs leading-relaxed rounded-md bg-[#1A1714] border border-[#302922] text-[#FFF9EF] focus:outline-none focus:border-[#F5BE30] resize-y"
                    />

                    <input
                      type="text"
                      value={entry.overlay.closing}
                      onChange={(e) =>
                        handleUpdateParsedItem(idx, {
                          ...entry.overlay,
                          closing: e.target.value,
                        })
                      }
                      placeholder="Câu kết (vàng sáng)..."
                      className="w-full px-3 py-2 text-sm rounded-md bg-[#1A1714] border border-[#302922] text-[#FFD84D] focus:outline-none focus:border-[#FFD84D]"
                    />
                  </div>
                ))
              )}
            </div>
          )}

          {/* Footer Apply Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#302922]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B0A393]">
              <HoaMaiIcon size={15} />
              <span className="tabular-nums text-[#FFF8E9] font-medium">
                Đã nhận diện {activeScripts.length} kịch bản hợp lệ
              </span>
              {sharedMedia ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FFD24C] truncate max-w-[260px]">
                    Tự ghép nền chung &ldquo;{sharedMedia.name}&rdquo;
                  </span>
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={activeScripts.length === 0 || isBatchExporting}
                onClick={() => handleApply('append')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#2E2721] disabled:opacity-40 text-[#FFD84D] border border-[#302922] transition-colors whitespace-nowrap"
              >
                Thêm nối tiếp (+{activeScripts.length})
              </button>
              <button
                type="button"
                disabled={activeScripts.length === 0 || isBatchExporting}
                onClick={() => handleApply('replace')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#F5BE30] hover:bg-[#FFD24C] disabled:opacity-40 text-[#12100E] transition-colors whitespace-nowrap"
              >
                Cập nhật & thay toàn bộ hàng đợi ({activeScripts.length})
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Batch Cards Grid */}
      {reels.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-center border border-dashed border-[#302922] rounded-xl bg-[#1A1714]/50">
          <HoaMaiIcon size={36} />
          <p className="text-sm font-medium text-[#FFF8E9]">Chưa có video nào trong danh sách</p>
          <p className="text-xs text-[#B0A393] max-w-sm">
            Dán kịch bản vào ô phía trên và bấm &ldquo;Cập nhật & thay toàn bộ hàng đợi&rdquo;, hoặc tải nhiều tệp MP4/MOV lên.
          </p>
          <button
            type="button"
            onClick={() => setShowImportDrawer(true)}
            className="mt-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#F5BE30] hover:bg-[#FFD24C] text-[#12100E] transition-colors"
          >
            Mở ô nhập kịch bản
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {reels.map((reel, idx) => (
            <article
              key={reel.id}
              className="flex flex-col rounded-xl bg-[#1A1714] border border-[#302922] overflow-hidden"
            >
              <div
                className="relative aspect-[9/16] bg-[#0D0B0A] overflow-hidden cursor-pointer group"
                onClick={() => onPreviewLayout(reel.id)}
                title="Bấm để xem trước video chạy 12 giây"
              >
                <BatchThumbnailCanvas reel={reel} layout={layout} />
                {reel.mediaType === 'video' ? (
                  <div className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/55 border border-[#FFD24C]/60 flex items-center justify-center text-[#FFD24C] opacity-90 group-hover:scale-105 transition-transform">
                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                  </div>
                ) : null}
              </div>

              <div className="p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#B0A393] tabular-nums">
                      {(idx + 1).toString().padStart(2, '0')} · {FIXED_VIDEO_DURATION_SEC}s cố định ·{' '}
                      {reel.mediaType === 'video' ? 'Video chuyển động' : 'Ảnh tĩnh'}
                    </p>
                    <h3 className="text-sm font-semibold text-[#FFF8E9] truncate mt-0.5">
                      {reel.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={isBatchExporting}
                    onClick={() => onRemoveReel(reel.id)}
                    aria-label={`Xóa ${reel.name}`}
                    className="w-8 h-8 rounded-md flex items-center justify-center text-[#B0A393] hover:text-[#FCA5A5] hover:bg-[#2E201E] disabled:opacity-40 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {reels.length > 1 ? (
                  <button
                    type="button"
                    disabled={isBatchExporting}
                    onClick={() => onApplyReelMediaToAll(reel.id)}
                    className="self-start text-[11px] font-medium text-[#FFD84D] hover:text-[#FFF8E9] underline underline-offset-4 disabled:opacity-40 transition-colors"
                  >
                    Dùng nền này cho tất cả {reels.length} nội dung
                  </button>
                ) : null}

                {reel.exportStatus === 'rendering' ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs text-[#FFD84D]">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Đang xuất MP4...</span>
                      </span>
                      <span className="font-mono tabular-nums">{reel.exportProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#302922] overflow-hidden">
                      <div
                        className="h-full bg-[#F5BE30] transition-all duration-150"
                        style={{ width: `${reel.exportProgress}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {reel.exportStatus === 'error' ? (
                  <p className="text-xs text-[#FCA5A5]">{reel.exportError || 'Xuất video thất bại.'}</p>
                ) : null}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onPreviewLayout(reel.id)}
                    title={reel.mediaType === 'video' ? 'Phát xem trước video 12s' : 'Xem trước bố cục chữ 12s'}
                    aria-label={`Xem trước ${reel.name}`}
                    className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#221E1A] hover:bg-[#2E2721] text-[#FFD24C] border border-[#302922] transition-colors shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectForEdit(reel.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#2E2721] text-[#FFF8E9] border border-[#302922] transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Biên tập</span>
                  </button>

                  {reel.exportStatus === 'done' && reel.exportedUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        triggerBlobDownload(
                          reel.exportedUrl!,
                          `${reel.name.replace(/\.(mp4|mov|webm)$/i, '')}-bich-ngoc.${reel.exportedExt || 'mp4'}`
                        )
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#F5BE30] hover:bg-[#FFD24C] text-[#12100E] transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải {reel.exportedExt?.toUpperCase() || 'MP4'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBatchExporting}
                      onClick={() => onExportSingle(reel.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#221E1A] hover:bg-[#F5BE30] hover:text-[#12100E] disabled:opacity-40 text-[#FFD84D] border border-[#F5BE30]/45 transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Xuất 12s</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
