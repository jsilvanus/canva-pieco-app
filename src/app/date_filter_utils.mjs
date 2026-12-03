/**
 * @typedef {Object} DateTimeFilter
 * @property {string} start - Start datetime-local ("YYYY-MM-DDTHH:mm") or ""
 * @property {string} end - End datetime-local ("YYYY-MM-DDTHH:mm") or ""
 * @property {boolean} permanentOnly - Only show permanent / undated items
 */

export const EMPTY_DATE_FILTER = Object.freeze({
  start: "",
  end: "",
  permanentOnly: false,
});

export function isDateFilterActive(filter) {
  if (!filter) return false;
  return Boolean(filter.permanentOnly || (filter.start && filter.start.trim()) || (filter.end && filter.end.trim()));
}

/**
 * Normalizes a date or datetime string into comparable bounds [startIso, endIso] in "YYYY-MM-DDTHH:mm".
 * Supports "YYYY-MM-DD", "YYYY-MM-DDTHH", "YYYY-MM-DDTHH:mm...", and "YYYY-MM-DD/YYYY-MM-DD".
 */
function parseEntryBounds(raw) {
  const str = String(raw ?? "").trim();
  if (!str) return null;
  if (str.includes("/")) {
    const [a, b] = str.split("/");
    const left = parseEntryBounds(a);
    const right = parseEntryBounds(b);
    if (left && right) return { start: left.start, end: right.end };
  }
  const dateOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(str);
  if (dateOnly) {
    return { start: `${dateOnly[1]}T00:00`, end: `${dateOnly[1]}T23:59` };
  }
  const dateHour = /^(\d{4}-\d{2}-\d{2}T\d{2})$/.exec(str);
  if (dateHour) {
    return { start: `${dateHour[1]}:00`, end: `${dateHour[1]}:59` };
  }
  const dateTime = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/.exec(str);
  if (dateTime) {
    return { start: dateTime[1], end: dateTime[1] };
  }
  return null;
}

/**
 * Checks whether an item with the given date strings matches the active DateTimeFilter.
 * @param {string[] | string | null | undefined} rawDates
 * @param {DateTimeFilter} filter
 * @returns {boolean}
 */
export function matchesDateFilter(rawDates, filter) {
  if (!isDateFilterActive(filter)) return true;

  const list = Array.isArray(rawDates)
    ? rawDates.map((d) => String(d ?? "").trim()).filter(Boolean)
    : rawDates
      ? [String(rawDates).trim()].filter(Boolean)
      : [];

  if (filter.permanentOnly) {
    return list.length === 0;
  }

  if (list.length === 0) return false;

  const filterStart = filter.start ? filter.start.trim() : "";
  const filterEnd = filter.end ? filter.end.trim() : "";

  return list.some((entry) => {
    const bounds = parseEntryBounds(entry);
    if (!bounds) return false;
    if (filterStart && bounds.end < filterStart) return false;
    if (filterEnd && bounds.start > filterEnd) return false;
    return true;
  });
}
