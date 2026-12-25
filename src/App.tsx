import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Plus } from 'lucide-react';
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_LAYOUT_CONFIG,
  FIXED_VIDEO_DURATION_SEC,
  INITIAL_REELS,
} from './constants/overlayTheme';
import {
  ActiveTab,
  OverlayLayoutConfig,
  ReelItem,
  ReelOverlayContent,
  SharedBatchMedia,
} from './types/studio';
import { ReelStage } from './components/ReelStage';
import { OverlayEditorPanel } from './components/OverlayEditorPanel';
import {
  BatchApplyMode,
  BatchStudioView,
} from './components/BatchStudioView';
import { BrandSpecView } from './components/BrandSpecView';
import { LayoutPreviewModal } from './components/LayoutPreviewModal';
import { HoaMaiIcon } from './components/HoaMaiIcon';
import {
  exportReelToMp4,
  triggerBlobDownload,
} from './utils/exportVideoMp4';
import { ParsedBatchScript } from './utils/batchScriptParser';
import {
  cleanOverlayLine,
  cleanPlainOverlayText,
} from './utils/textSanitizer';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('editor');
  const [reels, setReels] = useState<ReelItem[]>(INITIAL_REELS);
  const [activeReelId, setActiveReelId] = useState<string>(INITIAL_REELS[0].id);
  const [previewReelId, setPreviewReelId] = useState<string | null>(null);
  const [sharedMedia, setSharedMedia] = useState<SharedBatchMedia | null>(null);
  const [layout, setLayout] = useState<OverlayLayoutConfig>(DEFAULT_LAYOUT_CONFIG);
  const [isBatchExporting, setIsBatchExporting] = useState(false);
  const [isExportingSingle, setIsExportingSingle] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const addVideoRef = useRef<HTMLInputElement | null>(null);

  const activeReel =
    reels.find((r) => r.id === activeReelId) ?? reels[0] ?? null;

  const previewReel = previewReelId
    ? reels.find((r) => r.id === previewReelId) ?? null
    : null;

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleUpdateOverlay = (reelId: string, next: ReelOverlayContent) => {
    setReels((prev) =>
      prev.map((item) =>
        item.id === reelId
          ? {
              ...item,
              overlay: next,
              exportStatus: 'idle',
              exportProgress: 0,
            }
          : item
      )
    );
  };

  const handleSyncBrandToAll = (brandName: string) => {
    const cleaned = cleanPlainOverlayText(brandName).trim();
    setReels((prev) =>
      prev.map((item) => ({
        ...item,
        overlay: {
          ...item.overlay,
          brandName: cleaned,
        },
        exportStatus: 'idle',
        exportProgress: 0,
      }))
    );
    notify(
      cleaned
        ? `Đã đồng bộ tên thương hiệu "${cleaned.toUpperCase()}" cho tất cả video.`
        : 'Đã xóa tên thương hiệu trên tất cả video.'
    );
  };

  const createReelFromFile = (
    file: File,
    fallbackOverlay?: ReelOverlayContent
  ): ReelItem => {
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    return {
      id: `reel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      mediaType: isVideo ? 'video' : 'image',
      mediaUrl: url,
      file,
      durationSec: FIXED_VIDEO_DURATION_SEC,
      overlay: fallbackOverlay
        ? { ...fallbackOverlay, items: [...fallbackOverlay.items] }
        : {
            brandName: DEFAULT_BRAND_NAME,
            title: 'Tiêu đề chính ngắn gọn\ncùng Bích Ngọc',
            subtitle: 'Chia sẻ chân thật và tinh tế mỗi ngày',
            items: [
              'Điểm nhấn thứ nhất với **từ khóa** vàng sáng đậm',
              'Điểm nhấn thứ hai rõ nét, **dễ nhớ**',
              'Biểu tượng **hoa mai 5 cánh** đồng nhất',
            ],
            closing: 'Lưu lại để xem lại bất cứ khi nào bạn cần',
          },
      exportStatus: 'idle',
      exportProgress: 0,
    };
  };

  const handleSetSharedMedia = (file: File) => {
    const isVideo = file.type.startsWith('video/');
    const mediaUrl = URL.createObjectURL(file);
    const shared: SharedBatchMedia = {
      name: file.name,
      mediaType: isVideo ? 'video' : 'image',
      mediaUrl,
      file,
    };
    setSharedMedia(shared);
    setReels((prev) =>
      prev.map((item) => ({
        ...item,
        mediaType: shared.mediaType,
        mediaUrl: shared.mediaUrl,
        file: shared.file,
        durationSec: FIXED_VIDEO_DURATION_SEC,
        exportStatus: 'idle',
        exportProgress: 0,
        exportedUrl: undefined,
      }))
    );
    notify(
      `Đã áp dụng ${isVideo ? 'video' : 'ảnh'} "${file.name}" xuyên suốt cho toàn bộ ${reels.length} nội dung.`
    );
  };

  const handleApplyReelMediaToAll = (sourceId: string) => {
    const source = reels.find((r) => r.id === sourceId);
    if (!source) return;
    const shared: SharedBatchMedia = {
      name: source.name,
      mediaType: source.mediaType,
      mediaUrl: source.mediaUrl,
      file: source.file,
    };
    setSharedMedia(shared);
    setReels((prev) =>
      prev.map((item) => ({
        ...item,
        mediaType: shared.mediaType,
        mediaUrl: shared.mediaUrl,
        file: shared.file,
        durationSec: FIXED_VIDEO_DURATION_SEC,
        exportStatus: 'idle',
        exportProgress: 0,
        exportedUrl: undefined,
      }))
    );
    notify(
      `Đã dùng chung ${source.mediaType === 'video' ? 'video' : 'ảnh'} "${source.name}" cho tất cả ${reels.length} nội dung.`
    );
  };

  const handleClearSharedMedia = () => {
    setSharedMedia(null);
    notify('Đã tắt chế độ tự động khóa nền chung cho kịch bản mới.');
  };

  const handleReplaceActiveMedia = (file: File) => {
    if (!activeReel) return;
    const isVideo = file.type.startsWith('video/');
    const objectUrl = URL.createObjectURL(file);
    setReels((prev) =>
      prev.map((item) =>
        item.id === activeReel.id
          ? {
              ...item,
              name: file.name,
              mediaType: isVideo ? 'video' : 'image',
              mediaUrl: objectUrl,
              file,
              durationSec: FIXED_VIDEO_DURATION_SEC,
              exportStatus: 'idle',
              exportProgress: 0,
              exportedUrl: undefined,
            }
          : item
      )
    );
    notify(`Đã nạp tệp gốc: ${file.name} (xuất cố định 12s).`);
  };

  const handleAddFiles = (files: FileList) => {
    const newItems: ReelItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.type.startsWith('video/') || f.type.startsWith('image/')) {
        newItems.push(createReelFromFile(f, activeReel?.overlay));
      }
    }
    if (newItems.length > 0) {
      setReels((prev) => [...prev, ...newItems]);
      setActiveReelId(newItems[0].id);
      notify(`Đã thêm ${newItems.length} video (thời lượng cố định 12s).`);
    }
  };

  const handleRemoveReel = (id: string) => {
    setReels((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeReelId === id && next.length > 0) {
        setActiveReelId(next[0].id);
      }
      return next;
    });
    if (previewReelId === id) setPreviewReelId(null);
  };

  const makeSafeFilename = (rawTitle: string, index: number): string => {
    const slug = rawTitle
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42);
    return slug ? `${slug}.mp4` : `reel-hang-loat-${index + 1}.mp4`;
  };

  const handleApplyParsedBatch = (
    scripts: ParsedBatchScript[],
    mode: BatchApplyMode
  ) => {
    if (scripts.length === 0) {
      notify('Không tìm thấy kịch bản hợp lệ.');
      return;
    }

    const baseStamp = Date.now();
    const buildReelFromScript = (
      entry: ParsedBatchScript,
      idx: number,
      existing?: ReelItem
    ): ReelItem => {
      const sample = INITIAL_REELS[idx % INITIAL_REELS.length];
      const mediaSource = sharedMedia
        ? {
            mediaType: sharedMedia.mediaType,
            mediaUrl: sharedMedia.mediaUrl,
            file: sharedMedia.file,
          }
        : existing
        ? {
            mediaType: existing.mediaType,
            mediaUrl: existing.mediaUrl,
            file: existing.file,
          }
        : {
            mediaType: sample.mediaType,
            mediaUrl: sample.mediaUrl,
            file: undefined,
          };

      return {
        id: existing ? existing.id : `reel-batch-${baseStamp}-${idx}`,
        name:
          entry.name ||
          (existing && !existing.id.startsWith('reel-0')
            ? existing.name
            : makeSafeFilename(entry.overlay.title, idx)),
        ...mediaSource,
        durationSec: FIXED_VIDEO_DURATION_SEC,
        overlay: {
          brandName: entry.overlay.brandName,
          title: entry.overlay.title,
          subtitle: entry.overlay.subtitle,
          items: [...entry.overlay.items],
          closing: entry.overlay.closing,
        },
        exportStatus: 'idle',
        exportProgress: 0,
        exportedUrl: undefined,
        exportedExt: undefined,
      };
    };

    if (mode === 'replace') {
      const nextReels = scripts.map((entry, idx) =>
        buildReelFromScript(entry, idx, reels[idx])
      );
      setReels(nextReels);
      if (nextReels.length > 0) {
        setActiveReelId(nextReels[0].id);
      }
      notify(
        `Đã cập nhật toàn bộ hàng đợi với ${nextReels.length} kịch bản chuẩn hoa mai #F5BE30 (12s).`
      );
    } else {
      const appended = scripts.map((entry, idx) =>
        buildReelFromScript(entry, reels.length + idx)
      );
      setReels((prev) => [...prev, ...appended]);
      notify(
        `Đã thêm nối tiếp ${appended.length} kịch bản mới vào hàng đợi (tổng ${reels.length + appended.length}).`
      );
    }
  };

  const handleCleanAllLegacySymbols = () => {
    setReels((prev) =>
      prev.map((reel) => ({
        ...reel,
        overlay: {
          brandName: cleanPlainOverlayText(reel.overlay.brandName).trim(),
          title: cleanPlainOverlayText(reel.overlay.title).trim(),
          subtitle: cleanPlainOverlayText(reel.overlay.subtitle).trim(),
          items: reel.overlay.items
            .map((line) => cleanOverlayLine(line))
            .filter(Boolean),
          closing: cleanPlainOverlayText(reel.overlay.closing).trim(),
        },
      }))
    );
    notify('Đã làm sạch toàn bộ dấu tích xanh / emoji cũ trên tất cả video.');
  };

  const runExportForReel = async (
    reelId: string,
    signal?: AbortSignal,
    autoDownload = true
  ): Promise<boolean> => {
    const target = reels.find((r) => r.id === reelId);
    if (!target) return false;

    setReels((prev) =>
      prev.map((item) =>
        item.id === reelId
          ? {
              ...item,
              exportStatus: 'rendering',
              exportProgress: 2,
              exportError: undefined,
            }
          : item
      )
    );

    try {
      const result = await exportReelToMp4(target, layout, {
        width: 1080,
        height: 1920,
        fps: 30,
        signal,
        onProgress: (percent) => {
          setReels((prev) =>
            prev.map((item) =>
              item.id === reelId ? { ...item, exportProgress: percent } : item
            )
          );
        },
      });

      setReels((prev) =>
        prev.map((item) =>
          item.id === reelId
            ? {
                ...item,
                exportStatus: 'done',
                exportProgress: 100,
                exportedUrl: result.url,
                exportedExt: result.extension,
              }
            : item
        )
      );

      if (autoDownload) {
        triggerBlobDownload(result.url, result.filename);
      }

      if (result.extension === 'mp4') {
        notify(`Đã xuất ${result.filename} (cố định 12s, hoa mai vector sắc nét).`);
      } else {
        notify(
          `Trình duyệt không hỗ trợ bộ mã H.264, đã xuất tệp ${result.filename}.`
        );
      }
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể xuất video.';
      setReels((prev) =>
        prev.map((item) =>
          item.id === reelId
            ? {
                ...item,
                exportStatus: signal?.aborted ? 'idle' : 'error',
                exportProgress: 0,
                exportError: signal?.aborted ? undefined : message,
              }
            : item
        )
      );
      if (!signal?.aborted) {
        notify(message);
      }
      return false;
    }
  };

  const handleExportActive = async () => {
    if (!activeReel || isExportingSingle || isBatchExporting) return;
    setIsExportingSingle(true);
    await runExportForReel(activeReel.id, undefined, true);
    setIsExportingSingle(false);
  };

  const handleConfirmExportFromModal = async (reelId: string) => {
    if (isExportingSingle || isBatchExporting) return;
    setIsExportingSingle(true);
    await runExportForReel(reelId, undefined, true);
    setIsExportingSingle(false);
    setPreviewReelId(null);
  };

  const handleExportAllBatch = async () => {
    if (isBatchExporting || reels.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsBatchExporting(true);

    let completed = 0;
    for (const item of reels) {
      if (controller.signal.aborted) break;
      const ok = await runExportForReel(item.id, controller.signal, true);
      if (ok) completed += 1;
    }

    setIsBatchExporting(false);
    abortRef.current = null;
    if (!controller.signal.aborted && completed > 0) {
      notify(`Hoàn tất xuất hàng loạt ${completed}/${reels.length} video (12s).`);
    }
  };

  const handleCancelBatch = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#12100E] text-[#FFF8E9]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 px-6 bg-[#12100E]/95 backdrop-blur border-b border-[#302922] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('editor')}
          className="font-display text-base sm:text-lg font-bold tracking-wide text-[#FFF8E9] whitespace-nowrap shrink-0 hover:text-[#FFE07A] transition-colors"
        >
          REEL VIDEO STUDIO – BÍCH NGỌC
        </button>

        {/* Zone 2: Clean single-line typography navigation */}
        <nav
          className="hidden md:flex items-center gap-7 text-sm font-medium"
          aria-label="Điều hướng chính"
        >
          {(
            [
              { id: 'editor', label: 'Biên tập' },
              { id: 'batch', label: 'Tạo hàng loạt' },
              { id: 'spec', label: 'Quy chuẩn' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#FFF8E9]'
                    : 'text-[#B0A393] hover:text-[#FFF8E9]'
                }`}
              >
                {tab.label}
                {isActive ? (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#F5BE30]"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={!activeReel || isExportingSingle || isBatchExporting}
            onClick={
              activeTab === 'batch' ? handleExportAllBatch : handleExportActive
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#F5BE30] hover:bg-[#FFD24C] disabled:opacity-45 text-[#12100E] transition-colors whitespace-nowrap shrink-0"
          >
            {isExportingSingle || isBatchExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>
              {activeTab === 'batch'
                ? isBatchExporting
                  ? 'Đang xuất...'
                  : 'Xuất hàng loạt'
                : isExportingSingle
                ? `Đang xuất ${activeReel?.exportProgress ?? 0}%`
                : 'Xuất MP4 (12s)'}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Tab Row (visible only on small screens) */}
      <div className="md:hidden flex items-center justify-around border-b border-[#302922] bg-[#1A1714]">
        {(
          [
            { id: 'editor', label: 'Biên tập' },
            { id: 'batch', label: 'Tạo hàng loạt' },
            { id: 'spec', label: 'Quy chuẩn' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-2.5 text-xs font-medium transition-colors border-b-2 ${
              activeTab === tab.id
                ? 'border-[#F5BE30] text-[#FFF8E9]'
                : 'border-transparent text-[#B0A393]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1 flex flex-col">
        {activeTab === 'editor' && activeReel ? (
          <div className="flex-1 w-full max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12">
            {/* Left Reel Switcher Rail */}
            <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-[#302922] p-4 flex lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto studio-scrollbar">
              <div className="hidden lg:flex items-center justify-between text-xs text-[#B0A393] px-1">
                <span>Danh sách Reel</span>
                <span className="font-mono tabular-nums">{reels.length}</span>
              </div>

              <div className="flex lg:flex-col gap-2.5 min-w-0">
                {reels.map((item, idx) => {
                  const selected = item.id === activeReel.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveReelId(item.id)}
                      className={`text-left px-3 py-2.5 rounded-lg border transition-colors shrink-0 lg:shrink lg:w-full ${
                        selected
                          ? 'bg-[#221E1A] border-[#F5BE30]/75 text-[#FFF8E9]'
                          : 'bg-[#1A1714] border-[#302922] text-[#B0A393] hover:text-[#FFF8E9] hover:border-[#4A3F34]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                        <span>0{idx + 1} · {FIXED_VIDEO_DURATION_SEC}s</span>
                        {item.exportStatus === 'done' ? (
                          <span className="text-[#FFD24C]">Đã xuất</span>
                        ) : null}
                      </div>
                      <p className="text-xs font-medium mt-1 truncate max-w-[160px] lg:max-w-full">
                        {item.name}
                      </p>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => addVideoRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-dashed border-[#302922] hover:border-[#F5BE30]/60 text-xs text-[#B0A393] hover:text-[#FFE07A] transition-colors shrink-0 lg:w-full whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm video</span>
                </button>
                <input
                  ref={addVideoRef}
                  type="file"
                  multiple
                  accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleAddFiles(e.target.files);
                      e.currentTarget.value = '';
                    }
                  }}
                />
              </div>
            </aside>

            {/* Center 9:16 Live Preview Stage */}
            <section className="lg:col-span-5 p-6 lg:p-8 flex items-center justify-center bg-[#151310] border-b lg:border-b-0 lg:border-r border-[#302922]">
              <ReelStage
                reel={activeReel}
                layout={layout}
                onToggleSafeGuides={() =>
                  setLayout((prev) => ({
                    ...prev,
                    showSafeGuides: !prev.showSafeGuides,
                  }))
                }
                onOpenLayoutPreview={() => setPreviewReelId(activeReel.id)}
              />
            </section>

            {/* Right Overlay Editor Inspector */}
            <section className="lg:col-span-5 p-6 lg:h-[calc(100vh-4rem)] lg:overflow-hidden flex flex-col">
              <OverlayEditorPanel
                reel={activeReel}
                layout={layout}
                onUpdateOverlay={(next) =>
                  handleUpdateOverlay(activeReel.id, next)
                }
                onUpdateLayout={setLayout}
                onUploadMedia={handleReplaceActiveMedia}
                onSyncBrandToAll={handleSyncBrandToAll}
                onNotify={notify}
              />
            </section>
          </div>
        ) : activeTab === 'batch' ? (
          <BatchStudioView
            reels={reels}
            layout={layout}
            sharedMedia={sharedMedia}
            defaultBrandName={activeReel?.overlay.brandName ?? DEFAULT_BRAND_NAME}
            isBatchExporting={isBatchExporting}
            onUpdateLayout={setLayout}
            onSetSharedMedia={handleSetSharedMedia}
            onClearSharedMedia={handleClearSharedMedia}
            onApplyReelMediaToAll={handleApplyReelMediaToAll}
            onSelectForEdit={(id) => {
              setActiveReelId(id);
              setActiveTab('editor');
            }}
            onPreviewLayout={(id) => setPreviewReelId(id)}
            onAddFiles={handleAddFiles}
            onRemoveReel={handleRemoveReel}
            onApplyParsedBatch={handleApplyParsedBatch}
            onExportSingle={(id) => runExportForReel(id, undefined, true)}
            onExportAll={handleExportAllBatch}
            onCancelBatch={handleCancelBatch}
            onCleanAllLegacySymbols={handleCleanAllLegacySymbols}
            onNotify={notify}
          />
        ) : (
          <BrandSpecView />
        )}
      </main>

      {/* Pre-Export Full-Resolution Layout Preview Modal */}
      <LayoutPreviewModal
        reel={previewReel}
        layout={layout}
        isExporting={isExportingSingle || isBatchExporting}
        onClose={() => setPreviewReelId(null)}
        onConfirmExport={handleConfirmExportFromModal}
      />

      {/* Quiet Toast Feedback */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg bg-[#221E1A] border border-[#F5BE30]/55 text-xs font-medium text-[#FFF8E9] shadow-2xl max-w-sm"
        >
          <HoaMaiIcon size={16} />
          <span>{toast}</span>
        </div>
      ) : null}
    </div>
  );
}
