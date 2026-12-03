export type DateTimeFilter = {
  start: string;
  end: string;
  permanentOnly: boolean;
};

export const EMPTY_DATE_FILTER: Readonly<DateTimeFilter>;
export function isDateFilterActive(filter: DateTimeFilter | null | undefined): boolean;
export function matchesDateFilter(
  rawDates: string[] | string | null | undefined,
  filter: DateTimeFilter | null | undefined,
): boolean;
