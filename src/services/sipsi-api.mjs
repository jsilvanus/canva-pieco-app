import { getBearerToken } from "./auth.mjs";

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
    body: JSON.stringify({ title: trimmedTitle, description: trimmedDesc, sides }),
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
