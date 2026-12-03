import { getBearerToken } from "./auth.mjs";
import { CONFIG } from "../config.mjs";

export class SipsiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = "SipsiError";
    this.status = status;
    this.details = details;
  }
}

/**
 * Resolves the SiPSi leaflets collection URL from an ingest URL or base URL.
 * Accepts either `https://host/sipsi` or `https://host/sipsi/api/v1/leaflets`.
 */
export function resolveLeafletsUrl(baseUrl) {
  const clean = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!clean) throw new SipsiError("SiPSi base URL is not configured", 0);
  if (clean.endsWith("/api/v1/leaflets")) return clean;
  if (clean.endsWith("/api/v1")) return `${clean}/leaflets`;
  return `${clean}/api/v1/leaflets`;
}

const MOCK_SIPSI_SVG = (label, bg) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320" viewBox="0 0 240 320"><rect width="240" height="320" fill="${bg}"/><text x="50%" y="50%" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`,
  )}`;

const MOCK_LEAFLETS = [
  {
    id: "leaflet_mock_1",
    title: "Adventin käsiohjelma",
    description: "1. adventtisunnuntain messun käsiohjelma",
    hasPdf: true,
    sizeBytes: 245760,
    pageCount: 4,
    sides: "two-sided-long-edge",
    enableOn: "2026-11-29",
    disableOn: "2026-12-05",
    isActive: true,
    tags: ["Messu", "Adventti"],
    designId: "canva_mock_1",
    thumbnailUrl: MOCK_SIPSI_SVG("Adventti A4", "#6D28D9"),
    pdfUrl: "/api/v1/leaflets/leaflet_mock_1/pdf",
    creator: "Matti Meikäläinen",
    createdAt: "2026-11-25T10:00:00",
    updatedAt: "2026-11-25T10:00:00",
  },
  {
    id: "leaflet_mock_2",
    title: "Kauneimmat joululaulut -lauluvihko",
    description: "Yhteislauluvihko seurakuntalaisille",
    hasPdf: true,
    sizeBytes: 412000,
    pageCount: 8,
    sides: "two-sided-short-edge",
    enableOn: "2026-12-03",
    disableOn: "2026-12-26",
    isActive: true,
    tags: ["Musiikki", "Joulu"],
    designId: null,
    thumbnailUrl: MOCK_SIPSI_SVG("Joululaulut", "#1D4ED8"),
    pdfUrl: "/api/v1/leaflets/leaflet_mock_2/pdf",
    creator: "Kanttori Korhonen",
    createdAt: "2026-11-28T12:00:00",
    updatedAt: "2026-11-28T12:00:00",
  },
];

/**
 * Lists leaflets from SiPSi (`GET /api/v1/leaflets?includeInactive=true`).
 */
export async function listSipsiLeaflets({
  baseUrl,
  includeInactive = true,
  q = "",
  tag = "",
  fetch: fetchFn = globalThis.fetch,
} = {}) {
  let leafletsUrl = "";
  try {
    leafletsUrl = resolveLeafletsUrl(baseUrl);
  } catch (err) {
    if (CONFIG.isDev) return MOCK_LEAFLETS.map((l) => ({ ...l }));
    throw err;
  }

  const params = new URLSearchParams();
  if (includeInactive) params.set("includeInactive", "true");
  if (q && q.trim()) params.set("q", q.trim());
  if (tag && tag.trim()) params.set("tag", tag.trim());
  const qs = params.toString() ? `?${params.toString()}` : "";

  const token = await getBearerToken().catch(() => null);
  const headers = { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  try {
    const res = await fetchFn(`${leafletsUrl}${qs}`, { method: "GET", headers });
    if (!res.ok) {
      throw new SipsiError(`HTTP ${res.status} listing SiPSi leaflets`, res.status);
    }
    const data = await res.json();
    return Array.isArray(data?.items) ? data.items : [];
  } catch (err) {
    if (CONFIG.isDev) return MOCK_LEAFLETS.map((l) => ({ ...l }));
    throw err;
  }
}
/**
 * Lists distinct leaflet tags from SiPSi (`GET /api/v1/leaflets/tags`).
 */
export async function listSipsiTags({
  baseUrl,
  includeInactive = true,
  q = "",
  fetch: fetchFn = globalThis.fetch,
} = {}) {
  let leafletsUrl = "";
  try {
    leafletsUrl = resolveLeafletsUrl(baseUrl);
  } catch {
    if (CONFIG.isDev) {
      return [...new Set(MOCK_LEAFLETS.flatMap((l) => l.tags || []))].sort((a, b) => a.localeCompare(b));
    }
    return [];
  }

  const params = new URLSearchParams();
  if (includeInactive) params.set("includeInactive", "true");
  if (q && q.trim()) params.set("q", q.trim());
  const qs = params.toString() ? `?${params.toString()}` : "";

  const token = await getBearerToken().catch(() => null);
  const headers = { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };

  try {
    const res = await fetchFn(`${leafletsUrl}/tags${qs}`, { method: "GET", headers });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    if (CONFIG.isDev) {
      return [...new Set(MOCK_LEAFLETS.flatMap((l) => l.tags || []))].sort((a, b) => a.localeCompare(b));
    }
    return [];
  }
}

/**
 * Enables or disables a SiPSi leaflet (`PATCH /api/v1/leaflets/:id` with `{ isActive }`).
 */
export async function setSipsiLeafletActive({ baseUrl, leafletId, isActive, fetch: customFetch = fetch }) {
  if (!leafletId) throw new SipsiError("Leaflet ID is required.", 400);
  const leafletsUrl = resolveLeafletsUrl(baseUrl);
  if (!leafletsUrl) {
    if (CONFIG.isDev) return { id: leafletId, isActive: Boolean(isActive), isSimulated: true };
    throw new SipsiError("SiPSi service URL is not configured.", 400);
  }
  const token = await getBearerToken();
  const res = await customFetch(`${leafletsUrl}/${encodeURIComponent(leafletId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ isActive: Boolean(isActive) }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new SipsiError(body?.error || body?.message || `SiPSi update failed (${res.status})`, res.status, body);
  }
  return await res.json().catch(() => ({ id: leafletId, isActive: Boolean(isActive) }));
}

/**
 * Publishes an exported Canva PDF brochure to SiPSi:
 * 1. Creates (or updates) the leaflet metadata (`POST /api/v1/leaflets` or `PATCH /api/v1/leaflets/:id`)
 * 2. Downloads the Canva-exported PDF from `pdfUrl`
 * 3. Uploads the PDF bytes as multipart `file` to `PUT /api/v1/leaflets/:id/pdf`
 */
export async function publishLeafletToSipsi({
  baseUrl,
  title,
  description = "",
  sides = "one-sided",
  enableOn = null,
  disableOn = null,
  tags,
  designId = null,
  pdfUrl,
  leafletId = null,
  fetch: fetchFn = globalThis.fetch,
}) {
  const leafletsUrl = resolveLeafletsUrl(baseUrl);
  const token = await getBearerToken().catch(() => null);
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  const trimmedTitle = String(title || "").trim().slice(0, 200);
  if (!trimmedTitle) {
    throw new SipsiError("Leaflet title is required", 400);
  }
  const trimmedDesc = String(description || "").trim().slice(0, 2000);

  // Step 1: Create or update leaflet metadata
  const metaEndpoint = leafletId
    ? `${leafletsUrl}/${encodeURIComponent(leafletId)}`
    : leafletsUrl;
  const metaMethod = leafletId ? "PATCH" : "POST";

  const metaRes = await fetchFn(metaEndpoint, {
    method: metaMethod,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeaders,
    },
    body: JSON.stringify({
      title: trimmedTitle,
      description: trimmedDesc,
      sides,
      ...(enableOn ? { enableOn } : {}),
      ...(disableOn ? { disableOn } : {}),
      ...(Array.isArray(tags) ? { tags: tags.map((t) => String(t).trim()).filter(Boolean) } : {}),
      ...(designId ? { designId } : {}),
    }),
  });

  if (!metaRes.ok) {
    let errBody = null;
    try {
      errBody = await metaRes.json();
    } catch {
      // ignore
    }
    throw new SipsiError(
      errBody?.error || errBody?.message || `HTTP ${metaRes.status} creating SiPSi leaflet`,
      metaRes.status,
      errBody,
    );
  }

  const leaflet = await metaRes.json();
  if (!leaflet?.id) {
    throw new SipsiError("SiPSi did not return a leaflet id", 502, leaflet);
  }

  // Step 2: Download exported PDF from Canva's temporary URL
  const pdfRes = await fetchFn(pdfUrl, { method: "GET" });
  if (!pdfRes.ok) {
    throw new SipsiError(`Failed to download exported PDF from Canva (HTTP ${pdfRes.status})`, pdfRes.status);
  }
  const pdfBuffer = await pdfRes.arrayBuffer();

  // Step 3: Upload PDF to SiPSi as multipart/form-data field 'file'
  const form = new FormData();
  const blob = new Blob([pdfBuffer], { type: "application/pdf" });
  form.append("file", blob, "leaflet.pdf");

  const uploadRes = await fetchFn(`${leafletsUrl}/${encodeURIComponent(leaflet.id)}/pdf`, {
    method: "PUT",
    headers: {
      Accept: "application/json",
      ...authHeaders,
    },
    body: form,
  });

  if (!uploadRes.ok) {
    let errBody = null;
    try {
      errBody = await uploadRes.json();
    } catch {
      // ignore
    }
    throw new SipsiError(
      errBody?.error || errBody?.message || `HTTP ${uploadRes.status} uploading PDF to SiPSi`,
      uploadRes.status,
      errBody,
    );
  }

  const updated = await uploadRes.json();
  return { leaflet: updated, leafletId: updated.id || leaflet.id };
}
