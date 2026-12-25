/**
 * Sanitizes overlay list text so green checkmarks, green squares, bullets,
 * or random device-dependent emojis never leak into preview or exported MP4.
 */

const FORBIDDEN_PREFIX_REGEX =
  /^(?:[\s\uFE0F\u200D]*)(?:[✅☑️✔️✓✔✗✘✕✖❎🟢🟩🟡🟨🟠🟧🔴🟥🔵🟦🟣🟪🟤🟫⚪⚫⬛⬜⭐🌟✨💫🌼🌸🌺🌻🌷🌹💐🌿🍃🍀•·▪▫▸▹►▻\-–—+*]+(?:\s*)?)+/gu;

const FORBIDDEN_INLINE_SYMBOLS =
  /[✅☑️✔️✓✔✗✘✕✖❎🟢🟩🟡🟨🟠🟧🔴🟥🔵🟦🟣🟪🟤🟫🌼🌸🌺🌻🌷🌹💐🌿🍃🍀]/gu;

/**
 * Strips leading checkmark/square/emoji symbols and any inline green/flower emojis.
 * Preserves Vietnamese letters, punctuation, numbers, and `**keyword**` markers.
 */
export function cleanOverlayLine(raw: string): string {
  return raw
    .replace(FORBIDDEN_PREFIX_REGEX, '')
    .replace(FORBIDDEN_INLINE_SYMBOLS, '')
    .replace(/\uFE0F/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function cleanPlainOverlayText(raw: string): string {
  return raw
    .replace(FORBIDDEN_INLINE_SYMBOLS, '')
    .replace(/\uFE0F/g, '')
    .replace(/[ \t]{2,}/g, ' ');
}

export function hasLegacyEmojiOrCheckmark(raw: string): boolean {
  const testPrefix =
    /^(?:[\s\uFE0F\u200D]*)[✅☑️✔️✓✔🟢🟩🌼🌸🌺🌻•▪▸\-+*]/u;
  const testInline = /[✅☑️✔️✓✔🟢🟩]/u;
  return testPrefix.test(raw) || testInline.test(raw);
}

export interface TextRun {
  text: string;
  isKeyword: boolean;
}

/**
 * Parses `**từ khóa quan trọng**` segments so they render in bright bold gold `#FFD24C`
 * while regular text renders in warm ivory `#FFF9EF`.
 */
export function parseKeywordRuns(line: string): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      runs.push({
        text: line.slice(lastIndex, match.index),
        isKeyword: false,
      });
    }
    if (match[1]) {
      runs.push({
        text: match[1],
        isKeyword: true,
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    runs.push({
      text: line.slice(lastIndex),
      isKeyword: false,
    });
  }

  return runs.length > 0 ? runs : [{ text: line, isKeyword: false }];
}
