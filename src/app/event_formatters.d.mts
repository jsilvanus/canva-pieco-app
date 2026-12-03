export type EventInsertMode = "single" | "separate";
export type EventFormatPreset = "multiline" | "compact" | "custom";

export interface EventFormatSettings {
  insertMode: EventInsertMode;
  preset: EventFormatPreset;
  customTemplate: string;
  showName: boolean;
  showDate: boolean;
  showPlace: boolean;
  showText: boolean;
  showParish: boolean;
  listSeparator?: string;
}

export const DEFAULT_CUSTOM_TEMPLATE: string;
export const DEFAULT_EVENT_FORMAT_SETTINGS: EventFormatSettings;

export function getEventDisplayParts(
  item: unknown,
  options?: { showParish?: boolean },
): { name: string; date: string; place: string; text: string; parish: string };

export function formatSingleEventText(item: unknown, settings?: Partial<EventFormatSettings>): string;

export function buildSingleEventBlocks(
  item: unknown,
  settings?: Partial<EventFormatSettings>,
): { key: string; label: string; text: string; bold?: boolean }[];

export function formatEventListText(items: unknown[], settings?: Partial<EventFormatSettings>): string;

export function buildEventListBlocks(
  items: unknown[],
  settings?: Partial<EventFormatSettings>,
): { key: string; text: string; bold?: boolean }[];
