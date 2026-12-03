export class SipsiError extends Error {
  status: number;
  details: unknown;
  constructor(message: string, status: number, details?: unknown);
}

export type SipsiSides = "one-sided" | "two-sided-long-edge" | "two-sided-short-edge";

export type SipsiLeaflet = {
  id: string;
  title: string;
  description: string;
  hasPdf: boolean;
  sizeBytes: number | null;
  pageCount?: number | null;
  sides: SipsiSides;
  enableOn: string | null;
  disableOn: string | null;
  isActive: boolean;
  tags?: string[];
  designId?: string | null;
  thumbnailUrl?: string | null;
  pdfUrl?: string | null;
  creator?: string | null;
  createdAt: string;
  updatedAt: string;
};

export function resolveLeafletsUrl(baseUrl: string): string;
export function listSipsiLeaflets(opts?: {
  baseUrl?: string | null;
  includeInactive?: boolean;
  q?: string;
  tag?: string;
  fetch?: typeof fetch;
}): Promise<SipsiLeaflet[]>;

export function listSipsiTags(opts?: {
  baseUrl?: string | null;
  includeInactive?: boolean;
  q?: string;
  fetch?: typeof fetch;
}): Promise<string[]>;

export function publishLeafletToSipsi(args: {
  baseUrl: string;
  title: string;
  description?: string;
  sides?: SipsiSides;
  enableOn?: string | null;
  disableOn?: string | null;
  tags?: string[];
  designId?: string | null;
  pdfUrl: string;
  leafletId?: string | null;
  fetch?: typeof fetch;
}): Promise<{ leaflet: SipsiLeaflet; leafletId: string }>;

export function setSipsiLeafletActive(args: {
  baseUrl?: string | null;
  leafletId: string;
  isActive: boolean;
  fetch?: typeof fetch;
}): Promise<{ id: string; isActive: boolean }>;
