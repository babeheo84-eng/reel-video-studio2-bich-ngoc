import { ReelItem, ReelOverlayContent } from '../types/studio';
import { cleanOverlayLine, cleanPlainOverlayText } from './textSanitizer';

export interface ParsedBatchScript {
  name?: string;
  overlay: ReelOverlayContent;
}

/**
 * Parses multi-reel scripts separated by `---` (a line with 3 or more hyphens or equals).
 *
 * Supported block format:
 *   (Optional) [Tên file: abc.mp4]
 *   Line 1: Tiêu đề chính
 *   Line 2: Tiêu đề phụ (if block has >= 3 lines)
 *   Middle lines: Danh sách hoa mai (auto-strips checkmarks/bullets/emoji, keeps **từ khóa**)
 *   Last line: Câu kết (if block has >= 4 lines)
 */
export function parseBatchScriptsText(
  rawText: string,
  defaultBrandName: string
): ParsedBatchScript[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized
    .split(/\n\s*[-=]{3,}\s*\n/g)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  const results: ParsedBatchScript[] = [];

  for (const block of blocks) {
    let lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) continue;

    // Optional filename header: `Tên: ...` or `[...]`
    let customName: string | undefined;
    const nameMatch = lines[0].match(/^(?:Tên|File|Video)\s*:\s*(.+)$/i);
    if (nameMatch && nameMatch[1]) {
      customName = nameMatch[1].trim();
      lines = lines.slice(1);
    }

    if (lines.length === 0) continue;

    const title = cleanPlainOverlayText(lines[0] || '').trim();
    const subtitle =
      lines.length >= 3 ? cleanPlainOverlayText(lines[1] || '').trim() : '';
    const closing =
      lines.length >= 4
        ? cleanPlainOverlayText(lines[lines.length - 1] || '').trim()
        : '';

    const itemStart = lines.length >= 3 ? 2 : 1;
    const itemEnd = lines.length >= 4 ? lines.length - 1 : lines.length;
    const items = lines
      .slice(itemStart, itemEnd)
      .map((line) => cleanOverlayLine(line))
      .filter((line) => line.length > 0);

    results.push({
      name: customName,
      overlay: {
        brandName: cleanPlainOverlayText(defaultBrandName).trim(),
        title,
        subtitle,
        items,
        closing,
      },
    });
  }

  return results;
}

/**
 * Converts existing queued reels back into editable `---`-separated batch script text
 * so users can revise all scripts at once and re-apply cleanly.
 */
export function serializeReelsToScriptText(reels: ReelItem[]): string {
  return reels
    .map((reel) => {
      const lines: string[] = [];
      const singleLineTitle = reel.overlay.title.replace(/\n+/g, ' ').trim();
      if (singleLineTitle) lines.push(singleLineTitle);
      if (reel.overlay.subtitle.trim()) lines.push(reel.overlay.subtitle.trim());
      for (const item of reel.overlay.items) {
        const cleaned = item.trim();
        if (cleaned) lines.push(`- ${cleaned}`);
      }
      if (reel.overlay.closing.trim()) lines.push(reel.overlay.closing.trim());
      return lines.join('\n');
    })
    .filter((block) => block.trim().length > 0)
    .join('\n---\n');
}
