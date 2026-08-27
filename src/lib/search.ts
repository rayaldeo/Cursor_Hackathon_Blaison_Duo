import type { DriftFile, ParsedQuery, SearchHit } from "../types";

const TYPE_MAP: Record<string, { exts: string[]; kinds: string[]; label: string }> = {
  pdf: { exts: ["PDF"], kinds: [], label: "PDF" },
  pdfs: { exts: ["PDF"], kinds: [], label: "PDF" },
  image: { exts: ["PNG", "JPG", "JPEG", "WEBP", "GIF"], kinds: ["image"], label: "image" },
  images: { exts: ["PNG", "JPG", "JPEG", "WEBP", "GIF"], kinds: ["image"], label: "image" },
  png: { exts: ["PNG"], kinds: [], label: "PNG" },
  photo: { exts: ["PNG", "JPG", "JPEG"], kinds: ["image"], label: "image" },
  photos: { exts: ["PNG", "JPG", "JPEG"], kinds: ["image"], label: "image" },
  video: { exts: ["MP4", "MOV", "WEBM"], kinds: ["video"], label: "video" },
  videos: { exts: ["MP4", "MOV", "WEBM"], kinds: ["video"], label: "video" },
  spreadsheet: { exts: ["XLSX", "CSV"], kinds: ["spreadsheet"], label: "spreadsheet" },
  spreadsheets: { exts: ["XLSX", "CSV"], kinds: ["spreadsheet"], label: "spreadsheet" },
  excel: { exts: ["XLSX"], kinds: ["spreadsheet"], label: "spreadsheet" },
  zip: { exts: ["ZIP"], kinds: ["archive"], label: "ZIP" },
  archive: { exts: ["ZIP"], kinds: ["archive"], label: "archive" },
  doc: { exts: ["DOCX", "PDF"], kinds: ["document"], label: "document" },
  docs: { exts: ["DOCX", "PDF"], kinds: ["document"], label: "document" },
  document: { exts: ["DOCX", "PDF"], kinds: ["document"], label: "document" },
  svg: { exts: ["SVG"], kinds: ["design"], label: "SVG" },
};

const STOP = new Set([
  "i",
  "me",
  "my",
  "the",
  "a",
  "an",
  "of",
  "for",
  "to",
  "in",
  "on",
  "and",
  "or",
  "about",
  "with",
  "from",
  "that",
  "this",
  "those",
  "these",
  "edited",
  "modified",
  "updated",
  "opened",
  "changed",
  "files",
  "file",
  "show",
  "find",
  "search",
  "last",
  "past",
  "week",
  "weeks",
  "month",
  "months",
  "day",
  "days",
  "today",
  "yesterday",
  "ago",
  "large",
  "big",
  "huge",
]);

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function parseDateRange(text: string, now: Date): { from: Date | null; to: Date | null; label: string | null } {
  const t = text.toLowerCase();
  const to = now;
  if (/\btoday\b/.test(t)) {
    return { from: startOfDay(now), to, label: "today" };
  }
  if (/\byesterday\b/.test(t)) {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { from: startOfDay(y), to: startOfDay(now), label: "yesterday" };
  }
  if (/\bthis week\b/.test(t)) {
    const from = new Date(now);
    const day = from.getDay() || 7;
    from.setDate(from.getDate() - day + 1);
    return { from: startOfDay(from), to, label: "this week" };
  }
  if (/\blast week\b|\bpast week\b|\bthis past week\b/.test(t)) {
    const from = new Date(now);
    from.setDate(from.getDate() - 7);
    return { from, to, label: "last week" };
  }
  if (/\blast month\b|\bpast month\b/.test(t)) {
    const from = new Date(now);
    from.setMonth(from.getMonth() - 1);
    return { from, to, label: "last month" };
  }
  const days = t.match(/\b(?:last|past|in the last)\s+(\d+)\s+days?\b/) || t.match(/\b(\d+)\s+days?\s+ago\b/);
  if (days) {
    const n = Number(days[1]);
    const from = new Date(now);
    from.setDate(from.getDate() - n);
    return { from, to, label: `${n} days` };
  }
  return { from: null, to: null, label: null };
}

export function parseQuery(raw: string, now = new Date()): ParsedQuery {
  const lower = raw.toLowerCase();
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  const types: string[] = [];
  for (const tok of tokens) {
    if (TYPE_MAP[tok] && !types.includes(tok)) types.push(tok);
  }
  const { from, to, label } = parseDateRange(lower, now);
  const topics = tokens.filter((tok) => !STOP.has(tok) && !TYPE_MAP[tok] && !/^\d+$/.test(tok));
  return {
    raw,
    types,
    dateFrom: from,
    dateTo: to,
    dateLabel: label,
    topics,
    largeOnly: /\blarge files?\b|\bbig files?\b|\bover \d/.test(lower),
    sharedOnly: /\bshared\b/.test(lower),
    starredOnly: /\bstarr?ed\b|\bstarred\b/.test(lower),
  };
}

function typeMatch(file: DriftFile, types: string[]): { ok: boolean; label: string | null } {
  if (!types.length) return { ok: true, label: null };
  for (const t of types) {
    const spec = TYPE_MAP[t];
    if (spec.exts.includes(file.ext) || spec.kinds.includes(file.kind)) {
      return { ok: true, label: spec.label };
    }
  }
  return { ok: false, label: null };
}

export function searchFiles(files: DriftFile[], raw: string, now = new Date()): SearchHit[] {
  const q = parseQuery(raw, now);
  const query = raw.trim();
  if (!query) return [];

  const hits: SearchHit[] = [];
  for (const file of files) {
    if (file.trashed) continue;
    const reasons: string[] = [];
    let score = 0;

    const { ok, label } = typeMatch(file, q.types);
    if (!ok) continue;
    if (label) {
      reasons.push(`${label} file`);
      score += 8;
    }

    const modified = new Date(file.modifiedAt);
    if (q.dateFrom && modified < q.dateFrom) continue;
    if (q.dateTo && modified > q.dateTo) continue;
    if (q.dateLabel) {
      reasons.push(`edited ${q.dateLabel}`);
      score += 6;
    }

    if (q.largeOnly) {
      if (file.sizeBytes < 10_000_000) continue;
      reasons.push("large file");
      score += 3;
    }
    if (q.sharedOnly) {
      if (!file.shared) continue;
      reasons.push("shared with you");
      score += 3;
    }
    if (q.starredOnly) {
      if (!file.starred) continue;
      reasons.push("starred");
      score += 3;
    }

    const hayName = file.name.toLowerCase();
    const hayContent = file.content.toLowerCase();
    const hayTags = file.tags.join(" ").toLowerCase();
    const nameHits: string[] = [];
    const contentHits: string[] = [];

    for (const topic of q.topics) {
      const variants = stems(topic);
      const inName = variants.some((v) => hayName.includes(v));
      const inContent = variants.some((v) => hayContent.includes(v));
      const inTags = variants.some((v) => hayTags.includes(v));
      if (!inName && !inContent && !inTags) continue;
      if (inName) {
        nameHits.push(topic);
        score += 10;
      }
      if (inContent || inTags) {
        contentHits.push(topic);
        score += 7;
      }
    }

    if (q.topics.length && !nameHits.length && !contentHits.length && !q.types.length) {
      continue;
    }
    if (q.topics.length && !nameHits.length && !contentHits.length && q.types.length) {
      // type-only match still allowed if topics miss, but rank lower
      score -= 4;
    }

    if (nameHits.length && contentHits.length) {
      reasons.push(`Matched: "${[...new Set([...nameHits, ...contentHits])].join('", "')}" in filename & contents`);
    } else if (nameHits.length) {
      reasons.push(`Matched: "${nameHits.join('", "')}" in filename`);
    } else if (contentHits.length) {
      const unique = [...new Set(contentHits)];
      reasons.push(
        unique.some((t) => hayTags.includes(t) && !hayContent.includes(t))
          ? `Matched: ${unique.map((t) => `"${t}"`).join(", ")} · similar topic`
          : `Matched: ${unique.map((t) => `"${t}"`).join(", ")} in contents`,
      );
    }

    if (!reasons.length) {
      if (hayName.includes(query.toLowerCase()) || hayContent.includes(query.toLowerCase())) {
        reasons.push("Matched filename or contents");
        score += 2;
      } else if (q.types.length || q.dateLabel) {
        reasons.push("Matched filters");
      } else {
        continue;
      }
    }

    hits.push({ file, score, reasons });
  }

  return hits.sort((a, b) => b.score - a.score || b.file.modifiedAt.localeCompare(a.file.modifiedAt));
}

export const SUGGESTED_CHIPS = [
  "PDFs I edited last week about taxes",
  "Images",
  "This week",
  "Shared with me",
  "Large files",
] as const;

export function queryTokens(q: ParsedQuery): { label: string; kind: "type" | "date" | "topic" | "flag" }[] {
  const tokens: { label: string; kind: "type" | "date" | "topic" | "flag" }[] = [];
  for (const t of q.types) {
    const spec = TYPE_MAP[t];
    if (spec) tokens.push({ label: spec.label, kind: "type" });
  }
  if (q.dateLabel) tokens.push({ label: q.dateLabel, kind: "date" });
  for (const topic of q.topics) tokens.push({ label: topic, kind: "topic" });
  if (q.largeOnly) tokens.push({ label: "large", kind: "flag" });
  if (q.sharedOnly) tokens.push({ label: "shared", kind: "flag" });
  if (q.starredOnly) tokens.push({ label: "starred", kind: "flag" });
  return tokens.filter((t, i, arr) => arr.findIndex((x) => x.label === t.label && x.kind === t.kind) === i);
}

function stems(word: string): string[] {
  const out = [word];
  if (word.endsWith("ies") && word.length > 4) out.push(`${word.slice(0, -3)}y`);
  if (word.endsWith("es") && word.length > 4) out.push(word.slice(0, -2));
  if (word.endsWith("s") && word.length > 3) out.push(word.slice(0, -1));
  return [...new Set(out)];
}
