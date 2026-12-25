export type KeywordHighlightMode = 'auto' | 'lead' | 'manual' | 'none';

export interface OverlayLayoutConfig {
  /** Vertical alignment mode: 'center' mathematically centers the entire overlay block in the 9:16 frame */
  verticalAlign: 'center' | 'custom';
  /** Vertical block start position as % of frame height when verticalAlign is 'custom' */
  blockTopPercent: number;
  /** Global font scale multiplier (0.8 to 1.25) */
  textScale: number;
  /** Unified Hoa Mai 5-petal icon size in px at 1080px reference width */
  blossomSizePx: number;
  /** Dark brown stroke width in px at 1080px reference width */
  strokeWidthPx: number;
  /** Show subtle safe-zone overlay guides in editor preview ONLY (never exported) */
  showSafeGuides: boolean;
  /** Video scaling mode: cover (fill 9:16) or contain (keep full uncropped frame) */
  videoFit: 'cover' | 'contain';
  /** Brand name placement on the Reel overlay */
  brandPosition: 'top' | 'bottom';
  /** Soft background blur in px at 1080px reference width (0 = sharp) */
  bgBlurPx: number;
  /** Background brightness percentage (50..140, 100 = original) */
  bgBrightnessPercent: number;
  /** Subtle uniform dark veil over background media (0..55%) so text pops */
  bgDimOpacity: number;
  /** Automatic or manual bright gold keyword highlighting mode for list items */
  keywordMode: KeywordHighlightMode;
}

export interface ReelOverlayContent {
  /** Custom brand name rendered in bright bold gold */
  brandName: string;
  title: string;
  subtitle: string;
  items: string[];
  closing: string;
}

export type ExportStatus = 'idle' | 'rendering' | 'done' | 'error';

export interface ReelItem {
  id: string;
  name: string;
  /** Source media type */
  mediaType: 'image' | 'video';
  /** Object URL or static asset URL */
  mediaUrl: string;
  /** Original uploaded file (when uploaded by user) */
  file?: File;
  /** Video or preview duration in seconds */
  durationSec: number;
  /** Text overlay content */
  overlay: ReelOverlayContent;
  /** Export status for batch queue */
  exportStatus: ExportStatus;
  /** 0..100 progress */
  exportProgress: number;
  /** Blob URL of exported video */
  exportedUrl?: string;
  /** Actual filename extension produced ('mp4' or 'webm') */
  exportedExt?: 'mp4' | 'webm';
  /** Export error message if failed */
  exportError?: string;
}

export interface SharedBatchMedia {
  name: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  file?: File;
}

export type ActiveTab = 'editor' | 'batch' | 'spec';
