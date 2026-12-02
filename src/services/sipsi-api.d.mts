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
  sides: SipsiSides;
  createdAt: string;
  updatedAt: string;
};

export function resolveLeafletsUrl(baseUrl: string): string;

export function publishLeafletToSipsi(args: {
  baseUrl: string;
  title: string;
  description?: string;
  sides?: SipsiSides;
  pdfUrl: string;
  leafletId?: string | null;
  fetch?: typeof fetch;
}): Promise<{ leaflet: SipsiLeaflet; leafletId: string }>;
