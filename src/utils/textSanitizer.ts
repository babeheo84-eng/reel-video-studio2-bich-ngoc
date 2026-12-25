import { KeywordHighlightMode } from '../types/studio';

/**
 * Sanitizes overlay list text so green checkmarks, green squares, bullets,
 * or random device-dependent emojis never leak into preview or exported MP4.
 */

const FORBIDDEN_PREFIX_REGEX =
  /^(?:[\s\uFE0F\u200D]*)(?:[✅☑️✔️✓✔✗✘✕✖❎🟢🟩🟡🟨🟠🟧🔴🟥🔵🟦🟣🟪🟤🟫⚪⚫⬛⬜⭐🌟✨💫🌼🌸🌺🌻🌷🌹💐🌿🍃🍀•·▪▫▸▹►▻\-–—+]+(?:\s*)?)+/gu;

const FORBIDDEN_INLINE_SYMBOLS =
  /[✅☑️✔️✓✔✗✘✕✖❎🟢🟩🟡🟨🟠🟧🔴🟥🔵🟦🟣🟪🟤🟫🌼🌸🌺🌻🌷🌹💐🌿🍃🍀]/gu;

/**
 * Strips leading checkmark/square/emoji symbols and any inline green/flower emojis.
 * Preserves Vietnamese letters, punctuation, numbers, and optional `*keyword*` / `**keyword**` markers.
 */
export function cleanOverlayLine(raw: string): string {
  return raw
    .replace(FORBIDDEN_PREFIX_REGEX, '')
    .replace(/^\*\s+/, '') // strip markdown bullet `* item` while keeping `**bold**` or `*word*`
    .replace(FORBIDDEN_INLINE_SYMBOLS, '')
    .replace(/\uFE0F/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function cleanPlainOverlayText(raw: string): string {
  return raw
    .replace(FORBIDDEN_INLINE_SYMBOLS, '')
    .replace(/\uFE0F/g, '')
    .replace(/\*{1,2}/g, '')
    .replace(/[ \t]{2,}/g, ' ');
}

export function hasLegacyEmojiOrCheckmark(raw: string): boolean {
  const testPrefix =
    /^(?:[\s\uFE0F\u200D]*)[✅☑️✔️✓✔🟢🟩🌼🌸🌺🌻•▪▸\-+]/u;
  const testInline = /[✅☑️✔️✓✔🟢🟩]/u;
  return testPrefix.test(raw) || testInline.test(raw);
}

export interface TextRun {
  text: string;
  isKeyword: boolean;
}

/**
 * Strips any stray markdown asterisk characters from rendered output so `*` never shows on video.
 */
function stripAsterisks(text: string): string {
  return text.replace(/\*+/g, '');
}

/**
 * Checks whether a line has explicit `*...*` or `**...**` markup.
 */
function parseExplicitAsteriskRuns(line: string): {
  runs: TextRun[];
  hasMarkup: boolean;
} {
  const runs: TextRun[] = [];
  // Matches **phrase** or *phrase* (without allowing leading/trailing spaces inside single *)
  const regex = /\*\*([^*]+?)\*\*|\*([^*\s][^*]*?)\*/g;
  let lastIndex = 0;
  let hasMarkup = false;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    hasMarkup = true;
    if (match.index > lastIndex) {
      const before = stripAsterisks(line.slice(lastIndex, match.index));
      if (before) runs.push({ text: before, isKeyword: false });
    }
    const kw = match[1] ?? match[2] ?? '';
    if (kw) {
      runs.push({ text: stripAsterisks(kw), isKeyword: true });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    const rest = stripAsterisks(line.slice(lastIndex));
    if (rest) runs.push({ text: rest, isKeyword: false });
  }

  return { runs: runs.length > 0 ? runs : [{ text: stripAsterisks(line), isKeyword: false }], hasMarkup };
}

/**
 * Highlights the short label before a colon (e.g. `Buổi sáng: uống trà ấm`)
 * or the first 2–3 words of a plain line.
 */
function highlightLeadPhrase(plain: string): TextRun[] {
  const colonIdx = plain.indexOf(':');
  if (colonIdx > 1 && colonIdx <= Math.min(28, plain.length * 0.6)) {
    return [
      { text: plain.slice(0, colonIdx + 1), isKeyword: true },
      { text: plain.slice(colonIdx + 1), isKeyword: false },
    ].filter((r) => r.text.length > 0);
  }

  const words = plain.split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return [{ text: plain, isKeyword: false }];
  }
  const leadCount = words.length >= 6 ? 3 : 2;
  const lead = words.slice(0, leadCount).join(' ');
  const rest = ' ' + words.slice(leadCount).join(' ');
  return [
    { text: lead, isKeyword: true },
    { text: rest, isKeyword: false },
  ];
}

const VI_FILLER_WORDS = new Set([
  'và', 'là', 'của', 'cho', 'với', 'trong', 'khi', 'để', 'mỗi', 'rất',
  'nên', 'được', 'các', 'những', 'một', 'hai', 'này', 'đó', 'thì', 'hay',
  'hoặc', 'bằng', 'từ', 'về', 'như', 'vào', 'lên', 'ra', 'đi', 'lại',
  'hơn', 'nhất', 'không', 'chưa', 'đã', 'đang', 'sẽ', 'có', 'cần', 'giúp',
]);

/**
 * Automatically detects the most meaningful phrase to highlight in bright gold `#FFD24C`
 * when users paste plain Vietnamese copy WITHOUT manual `**...**` asterisks.
 *
 * Priority order:
 * 1. Short label before colon `:` (e.g. "Bước 1: làm sạch...")
 * 2. Quoted text `"..."` / `“...”`
 * 3. Numeric quantity + unit (e.g. `7 tiếng`, `15 phút`, `30 giây`, `100%`, `3 điều`)
 * 4. Opening meaningful 2–3 word phrase (skipping trailing filler words)
 */
function autoHighlightVietnameseLine(plain: string): TextRun[] {
  // 1. Colon label
  const colonIdx = plain.indexOf(':');
  if (colonIdx > 1 && colonIdx <= Math.min(28, plain.length * 0.6)) {
    return [
      { text: plain.slice(0, colonIdx + 1), isKeyword: true },
      { text: plain.slice(colonIdx + 1), isKeyword: false },
    ].filter((r) => r.text.length > 0);
  }

  // 2. Quoted phrase
  const quoteMatch = plain.match(/(["“'][^"”']{2,26}["”'])/);
  if (quoteMatch && quoteMatch.index !== undefined) {
    const start = quoteMatch.index;
    const end = start + quoteMatch[1].length;
    const runs: TextRun[] = [];
    if (start > 0) runs.push({ text: plain.slice(0, start), isKeyword: false });
    runs.push({ text: quoteMatch[1], isKeyword: true });
    if (end < plain.length) runs.push({ text: plain.slice(end), isKeyword: false });
    return runs;
  }

  // 3. Number + Vietnamese unit or percentage (e.g. "7 tiếng", "30 giây", "100%", "3 điều ưu tiên")
  const numMatch = plain.match(
    /\b(\d+(?:[.,]\d+)?(?:\s*(?:%|giây|phút|giờ|tiếng|ngày|tuần|tháng|năm|lít|ml|g|kg|điều|bước|lần|loại|cách))?)\b/i
  );
  if (numMatch && numMatch.index !== undefined && numMatch[1].length < plain.length * 0.75) {
    const start = numMatch.index;
    const end = start + numMatch[1].length;
    const runs: TextRun[] = [];
    if (start > 0) runs.push({ text: plain.slice(0, start), isKeyword: false });
    runs.push({ text: numMatch[1], isKeyword: true });
    if (end < plain.length) runs.push({ text: plain.slice(end), isKeyword: false });
    return runs;
  }

  // 4. Meaningful opening 2–3 words (trim trailing filler stopwords so highlight feels natural)
  const words = plain.split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return [{ text: plain, isKeyword: false }];
  }

  let take = words.length >= 6 ? 3 : 2;
  while (
    take > 1 &&
    VI_FILLER_WORDS.has(words[take - 1].toLowerCase().replace(/[.,;!?]+$/g, ''))
  ) {
    take -= 1;
  }

  // If the first word is a weak filler verb/preposition like "Dùng", "Thoa", "Giữ", keep 2–3 words together
  const lead = words.slice(0, take).join(' ');
  const rest = ' ' + words.slice(take).join(' ');
  return [
    { text: lead, isKeyword: true },
    { text: rest, isKeyword: false },
  ];
}

/**
 * Parses a list line into styled text runs (`#FFD24C` keyword vs `#FFF9EF` body)
 * according to the selected `KeywordHighlightMode`.
 * Never outputs raw `*` characters on the video frame.
 */
export function parseKeywordRuns(
  line: string,
  mode: KeywordHighlightMode = 'auto'
): TextRun[] {
  if (mode === 'none') {
    return [{ text: stripAsterisks(line), isKeyword: false }];
  }

  const { runs, hasMarkup } = parseExplicitAsteriskRuns(line);
  if (hasMarkup) {
    return runs;
  }

  const plain = stripAsterisks(line);
  if (mode === 'manual') {
    return [{ text: plain, isKeyword: false }];
  }

  if (mode === 'lead') {
    return highlightLeadPhrase(plain);
  }

  // mode === 'auto'
  return autoHighlightVietnameseLine(plain);
}
