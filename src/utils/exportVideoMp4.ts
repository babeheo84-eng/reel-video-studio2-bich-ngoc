import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { FIXED_VIDEO_DURATION_SEC } from '../constants/overlayTheme';
import { OverlayLayoutConfig, ReelItem } from '../types/studio';
import { loadHoaMaiCanvasBitmap } from '../components/HoaMaiIcon';
import { renderReelFrame } from './renderOverlayCanvas';

export interface ExportResult {
  blob: Blob;
  url: string;
  extension: 'mp4' | 'webm';
  filename: string;
}

export interface ExportOptions {
  width?: number;
  height?: number;
  fps?: number;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

function makeOutputFilename(rawName: string, ext: 'mp4' | 'webm'): string {
  const base = rawName.replace(/\.(mp4|mov|webm|m4v|jpg|jpeg|png)$/i, '').trim() || 'reel-bich-ngoc';
  return `${base}-bich-ngoc.${ext}`;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh nền video để xuất MP4.'));
    img.src = url;
  });
}

function loadVideoElement(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.muted = true;
    video.preload = 'auto';

    const onLoaded = () => {
      cleanup();
      resolve(video);
    };
    const onError = () => {
      cleanup();
      reject(new Error('Không thể đọc dữ liệu video gốc. Vui lòng thử tệp MP4 hoặc MOV khác.'));
    };
    const cleanup = () => {
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
    };

    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onError);
    video.src = url;
    video.load();
  });
}

function seekVideoTo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - timeSec) < 0.01 && video.readyState >= 2) {
      resolve();
      return;
    }

    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      clearTimeout(timeoutId);
      resolve();
    };

    // Guard against browsers stalling seeked events near EOF
    const timeoutId = window.setTimeout(() => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    }, 800);

    video.addEventListener('seeked', onSeeked);
    video.currentTime = Math.min(Math.max(0, timeSec), Math.max(0, (video.duration || 0.1) - 0.01));
  });
}

/**
 * Picks a supported H.264 AVC encoder config for MP4 export.
 */
async function pickSupportedAvcConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const codecs = [
    'avc1.4d0032', // Main Profile Level 5.0 (supports 1080x1920)
    'avc1.42002a', // Baseline Level 4.2
    'avc1.42001f', // Baseline Level 3.1
    'avc1.640028', // High Profile Level 4.0
  ];

  for (const codec of codecs) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration: 'prefer-hardware',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) {
        return config;
      }
    } catch {
      // Try next codec
    }
  }

  // Fallback to software acceleration
  for (const codec of codecs) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration: 'prefer-software',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) {
        return config;
      }
    } catch {
      // Try next codec
    }
  }

  return null;
}

/**
 * Exports audio track from original video when WebCodecs AudioEncoder & AudioContext allow it.
 * Fails silently to video-only MP4 if codec/audio decode isn't supported so export never breaks.
 */
async function encodeOriginalAudioIfSupported(
  item: ReelItem,
  muxer: Muxer<ArrayBufferTarget>
): Promise<boolean> {
  if (item.mediaType !== 'video' || !item.file) return false;
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;

  try {
    const arrayBuffer = await item.file.arrayBuffer();
    const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const sampleRate = audioBuffer.sampleRate;
    const numberOfChannels = Math.min(2, audioBuffer.numberOfChannels);

    const audioConfig: AudioEncoderConfig = {
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels,
      bitrate: 128_000,
    };
    const supported = await AudioEncoder.isConfigSupported(audioConfig);
    if (!supported.supported) {
      await audioCtx.close();
      return false;
    }

    const encoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: () => {
        // Ignore audio encoder errors gracefully
      },
    });
    encoder.configure(audioConfig);

    const frameSize = 1024;
    const totalFrames = audioBuffer.length;
    for (let offset = 0; offset < totalFrames; offset += frameSize) {
      const frames = Math.min(frameSize, totalFrames - offset);
      const planar = new Float32Array(frames * numberOfChannels);
      for (let ch = 0; ch < numberOfChannels; ch++) {
        const channelData = audioBuffer.getChannelData(ch);
        planar.set(channelData.subarray(offset, offset + frames), ch * frames);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: frames,
        numberOfChannels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });
      encoder.encode(audioData);
      audioData.close();
    }

    await encoder.flush();
    encoder.close();
    await audioCtx.close();
    return true;
  } catch {
    return false;
  }
}

/**
 * Fallback real-time recorder for environments without WebCodecs H.264 encoder.
 */
async function exportWithMediaRecorder(
  item: ReelItem,
  layout: OverlayLayoutConfig,
  hoaMaiBitmap: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<ExportResult> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas 2D để xuất video.');
  }

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const extension: 'mp4' | 'webm' = selectedMime.includes('mp4') ? 'mp4' : 'webm';

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(
    stream,
    selectedMime ? { mimeType: selectedMime, videoBitsPerSecond: 6_000_000 } : undefined
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: selectedMime || `video/${extension}` }));
    };
  });

  if (item.mediaType === 'video') {
    const video = await loadVideoElement(item.mediaUrl);
    const sourceDuration = Math.max(0.5, video.duration || FIXED_VIDEO_DURATION_SEC);
    const targetDurationMs = FIXED_VIDEO_DURATION_SEC * 1000;
    const start = performance.now();

    video.loop = sourceDuration < FIXED_VIDEO_DURATION_SEC;
    recorder.start(150);
    await video.play();

    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal?.aborted) {
          video.pause();
          recorder.stop();
          reject(new Error('Đã hủy quá trình xuất video.'));
          return;
        }
        renderReelFrame({
          ctx,
          width,
          height,
          mediaSource: video,
          mediaWidth: video.videoWidth || width,
          mediaHeight: video.videoHeight || height,
          overlay: item.overlay,
          layout,
          hoaMaiBitmap,
          drawSafeGuides: false,
        });
        const elapsed = performance.now() - start;
        onProgress?.(Math.min(99, Math.round((elapsed / targetDurationMs) * 100)));

        if (elapsed >= targetDurationMs) {
          resolve();
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });

    video.pause();
    recorder.stop();
  } else {
    const img = await loadImageElement(item.mediaUrl);
    const durationMs = FIXED_VIDEO_DURATION_SEC * 1000;
    const start = performance.now();

    recorder.start(150);
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal?.aborted) {
          recorder.stop();
          reject(new Error('Đã hủy quá trình xuất video.'));
          return;
        }
        renderReelFrame({
          ctx,
          width,
          height,
          mediaSource: img,
          mediaWidth: img.naturalWidth,
          mediaHeight: img.naturalHeight,
          overlay: item.overlay,
          layout,
          hoaMaiBitmap,
          drawSafeGuides: false,
        });
        const elapsed = performance.now() - start;
        onProgress?.(Math.min(99, Math.round((elapsed / durationMs) * 100)));
        if (elapsed >= durationMs) {
          resolve();
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });
    recorder.stop();
  }

  const blob = await stopped;
  onProgress?.(100);
  return {
    blob,
    url: URL.createObjectURL(blob),
    extension,
    filename: makeOutputFilename(item.name, extension),
  };
}

/**
 * Primary MP4 export pipeline:
 * 1. Waits for exact Google Fonts (`Playfair Display`, `Plus Jakarta Sans`) and
 *    high-DPI rasterized 5-petal Hoa Mai SVG bitmap.
 * 2. Draws every frame with untouched original video + crisp vector Hoa Mai overlay.
 * 3. Muxes into downloadable H.264 `.mp4` via WebCodecs + `mp4-muxer`.
 */
export async function exportReelToMp4(
  item: ReelItem,
  layout: OverlayLayoutConfig,
  options: ExportOptions = {}
): Promise<ExportResult> {
  const width = options.width ?? 1080;
  const height = options.height ?? 1920;
  const fps = options.fps ?? 30;
  const bitrate = width >= 1080 ? 8_000_000 : 4_500_000;

  // Guarantee webfonts & exact vector Hoa Mai icon are fully ready before frame 0
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  const hoaMaiBitmap = await loadHoaMaiCanvasBitmap();

  const avcConfig = await pickSupportedAvcConfig(width, height, fps, bitrate);
  if (!avcConfig) {
    return exportWithMediaRecorder(
      item,
      layout,
      hoaMaiBitmap,
      width,
      height,
      fps,
      options.onProgress,
      options.signal
    );
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể khởi tạo Canvas 2D.');
  }

  let hasAudio = false;
  let audioMeta: { numberOfChannels: number; sampleRate: number } | null = null;
  if (item.mediaType === 'video' && item.file && typeof AudioEncoder !== 'undefined') {
    try {
      const buf = await item.file.arrayBuffer();
      const tmpCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const decoded = await tmpCtx.decodeAudioData(buf.slice(0));
      const support = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate: decoded.sampleRate,
        numberOfChannels: Math.min(2, decoded.numberOfChannels),
        bitrate: 128_000,
      });
      if (support.supported) {
        hasAudio = true;
        audioMeta = {
          numberOfChannels: Math.min(2, decoded.numberOfChannels),
          sampleRate: decoded.sampleRate,
        };
      }
      await tmpCtx.close();
    } catch {
      hasAudio = false;
    }
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
      frameRate: fps,
    },
    ...(hasAudio && audioMeta
      ? {
          audio: {
            codec: 'aac',
            numberOfChannels: audioMeta.numberOfChannels,
            sampleRate: audioMeta.sampleRate,
          },
        }
      : {}),
    fastStart: 'in-memory',
  });

  let encodeError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(avcConfig);

  const frameDurationUs = Math.round(1_000_000 / fps);

  if (item.mediaType === 'video') {
    const video = await loadVideoElement(item.mediaUrl);
    const sourceDuration = Math.max(0.5, video.duration || FIXED_VIDEO_DURATION_SEC);
    const targetDuration = FIXED_VIDEO_DURATION_SEC;
    const totalFrames = Math.ceil(targetDuration * fps);

    for (let i = 0; i < totalFrames; i++) {
      if (options.signal?.aborted) {
        videoEncoder.close();
        throw new Error('Đã hủy quá trình xuất video.');
      }
      if (encodeError) {
        videoEncoder.close();
        throw encodeError;
      }

      // Seamlessly loop shorter videos or trim longer videos to exact 12s
      const timestampSec = (i / fps) % sourceDuration;
      await seekVideoTo(video, timestampSec);

      renderReelFrame({
        ctx,
        width,
        height,
        mediaSource: video,
        mediaWidth: video.videoWidth || width,
        mediaHeight: video.videoHeight || height,
        overlay: item.overlay,
        layout,
        hoaMaiBitmap,
        drawSafeGuides: false,
      });

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });

      videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();

      // Throttle encoder queue slightly to stay gentle on browser memory
      while (videoEncoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 8));
      }

      options.onProgress?.(Math.min(92, Math.round(((i + 1) / totalFrames) * 92)));
    }
  } else {
    const img = await loadImageElement(item.mediaUrl);
    const totalFrames = Math.ceil(FIXED_VIDEO_DURATION_SEC * fps);

    // Draw the crisp still frame + vector Hoa Mai overlay once, then encode cleanly
    renderReelFrame({
      ctx,
      width,
      height,
      mediaSource: img,
      mediaWidth: img.naturalWidth,
      mediaHeight: img.naturalHeight,
      overlay: item.overlay,
      layout,
      hoaMaiBitmap,
      drawSafeGuides: false,
    });

    for (let i = 0; i < totalFrames; i++) {
      if (options.signal?.aborted) {
        videoEncoder.close();
        throw new Error('Đã hủy quá trình xuất video.');
      }
      if (encodeError) {
        videoEncoder.close();
        throw encodeError;
      }

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();

      if (i % 10 === 0) {
        while (videoEncoder.encodeQueueSize > 8) {
          await new Promise((r) => setTimeout(r, 4));
        }
        options.onProgress?.(Math.min(95, Math.round(((i + 1) / totalFrames) * 95)));
      }
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();

  if (hasAudio && item.mediaType === 'video') {
    await encodeOriginalAudioIfSupported(item, muxer);
  }

  muxer.finalize();
  options.onProgress?.(100);

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  return {
    blob,
    url: URL.createObjectURL(blob),
    extension: 'mp4',
    filename: makeOutputFilename(item.name, 'mp4'),
  };
}

export function triggerBlobDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
