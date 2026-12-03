/**
 * Pure formatting helpers for single Katrina events and event lists.
 * Supports single-block templates (multiline, compact, custom) and separate-object output,
 * with per-field visibility toggles.
 */

export const DEFAULT_CUSTOM_TEMPLATE = "{name}\n{date} | {place}\n{text}";

export const DEFAULT_EVENT_FORMAT_SETTINGS = {
  insertMode: "single", // "single" | "separate"
  preset: "multiline", // "multiline" | "compact" | "custom"
  customTemplate: DEFAULT_CUSTOM_TEMPLATE,
  showName: true,
  showDate: true,
  showPlace: true,
  showText: true,
  showParish: false,
  listSeparator: "\n\n",
};

/**
 * Extracts normalized display parts for an EventItem.
 * @param {any} item
 * @param {{ showParish?: boolean }} [options]
 */
export function getEventDisplayParts(item, options = {}) {
  const name = String(item?.title ?? "").trim();
  const date = [item?.date_display, item?.time_display].filter(Boolean).join(" ").trim();
  const place = item?.venue
    ? `${item.venue}${item.venue_address ? ` (${item.venue_address})` : ""}`
    : "";
  const text = String(item?.slide_snippets?.short_body || item?.description_clean || "").trim();
  const parish = options.showParish && item?._tenantName ? String(item._tenantName).trim() : "";
  return { name, date, place, text, parish };
}

/**
 * Formats a single event into one text string according to format & visibility settings.
 * @param {any} item
 * @param {typeof DEFAULT_EVENT_FORMAT_SETTINGS} [settings]
 * @returns {string}
 */
export function formatSingleEventText(item, settings = DEFAULT_EVENT_FORMAT_SETTINGS) {
  const cfg = { ...DEFAULT_EVENT_FORMAT_SETTINGS, ...settings };
  const parts = getEventDisplayParts(item, { showParish: cfg.showParish });

  const name = cfg.showName ? parts.name : "";
  const date = cfg.showDate ? parts.date : "";
  const place = cfg.showPlace ? parts.place : "";
  const text = cfg.showText ? parts.text : "";
  const parish = cfg.showParish ? parts.parish : "";

  if (cfg.preset === "compact") {
    const head = [date, name].filter(Boolean).join(" — ");
    const tail = [place, parish].filter(Boolean).join(", ");
    const line1 = tail ? (head ? `${head} (${tail})` : tail) : head;
    return [line1, text].filter(Boolean).join("\n");
  }

  if (cfg.preset === "custom") {
    const tpl = String(cfg.customTemplate || DEFAULT_CUSTOM_TEMPLATE).replace(/\\n/g, "\n");
    const replaced = tpl
      .replace(/\{name\}/gi, name)
      .replace(/\{date\}/gi, date)
      .replace(/\{place\}/gi, place)
      .replace(/\{text\}/gi, text)
      .replace(/\{parish\}/gi, parish);
    return replaced
      .split(/\r?\n/)
      .map((line) => line.replace(/\s*\|\s*$/, "").replace(/^\s*\|\s*/, "").trim())
      .filter((line) => line.length > 0)
      .join("\n");
  }

  // Default: "multiline"
  const metaLine = [date, place, parish].filter(Boolean).join(" • ");
  return [name, metaLine, text].filter(Boolean).join("\n");
}

/**
 * Builds separate text blocks (one per visible field) for a single event.
 * @param {any} item
 * @param {typeof DEFAULT_EVENT_FORMAT_SETTINGS} [settings]
 * @returns {{ key: string; label: string; text: string; bold?: boolean }[]}
 */
export function buildSingleEventBlocks(item, settings = DEFAULT_EVENT_FORMAT_SETTINGS) {
  const cfg = { ...DEFAULT_EVENT_FORMAT_SETTINGS, ...settings };
  const parts = getEventDisplayParts(item, { showParish: cfg.showParish });
  const blocks = [];
  if (cfg.showName && parts.name) {
    blocks.push({ key: "name", label: "Name", text: parts.name, bold: true });
  }
  if (cfg.showDate && parts.date) {
    blocks.push({ key: "date", label: "Date", text: parts.date });
  }
  if (cfg.showPlace && parts.place) {
    blocks.push({ key: "place", label: "Place", text: parts.place });
  }
  if (cfg.showParish && parts.parish) {
    blocks.push({ key: "parish", label: "Parish", text: parts.parish });
  }
  if (cfg.showText && parts.text) {
    blocks.push({ key: "text", label: "Text", text: parts.text });
  }
  return blocks;
}

/**
 * Formats a list of events into one combined text string (or one block per event).
 * @param {any[]} items
 * @param {typeof DEFAULT_EVENT_FORMAT_SETTINGS} [settings]
 * @returns {string}
 */
export function formatEventListText(items, settings = DEFAULT_EVENT_FORMAT_SETTINGS) {
  const cfg = { ...DEFAULT_EVENT_FORMAT_SETTINGS, ...settings };
  const sep = typeof cfg.listSeparator === "string" ? cfg.listSeparator : "\n\n";
  return (Array.isArray(items) ? items : [])
    .map((item) => formatSingleEventText(item, cfg))
    .filter(Boolean)
    .join(sep);
}

/**
 * Builds text blocks for an event list: either 1 combined block or 1 block per event.
 * @param {any[]} items
 * @param {typeof DEFAULT_EVENT_FORMAT_SETTINGS} [settings]
 * @returns {{ key: string; text: string; bold?: boolean }[]}
 */
export function buildEventListBlocks(items, settings = DEFAULT_EVENT_FORMAT_SETTINGS) {
  const cfg = { ...DEFAULT_EVENT_FORMAT_SETTINGS, ...settings };
  const list = Array.isArray(items) ? items : [];
  if (cfg.insertMode === "separate") {
    return list
      .map((item, idx) => ({
        key: `event-${item?.id || idx}`,
        text: formatSingleEventText(item, cfg),
      }))
      .filter((b) => Boolean(b.text));
  }
  const combined = formatEventListText(list, cfg);
  return combined ? [{ key: "list", text: combined }] : [];
}
