// Local preview outside Canva (pnpm dev): test providers, simulated export, mock media & multi-view harness.
import "@canva/app-ui-kit/styles.css";
import { createRoot } from "react-dom/client";
import { TestAppI18nProvider } from "@canva/app-i18n-kit";
import { TestAppUiProvider } from "@canva/app-ui-kit";
import { App } from "./app/app";
import type { AppCollectionMode } from "./app/app";
import { setAuthFetchImpl, setOauthClient } from "./services/auth.mjs";
import { SettingsUi } from "./intents/content_publisher/settings_ui";
import { PreviewUi } from "./intents/content_publisher/preview_ui";

const params = new URLSearchParams(window.location.search);
const view = params.get("view") || "design";
const tab = (params.get("tab") || "kirkkovuosi") as AppCollectionMode | "settings";
const targetId = params.get("target") || "piprogram";
const mockMode = params.get("mock") || "connected"; // "connected" | "disconnected" | "none"
const mockUser = params.get("user") || "";

if (mockUser) {
  setOauthClient({
    requestAuthorization: async () => ({ status: "completed" }),
    getAccessToken: async () => ({ token: "mock-tunnus-token" }),
    deauthorize: async () => {},
  } as never);
  setAuthFetchImpl((async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      name: mockUser,
      rights: ["piprogram:write", "piprogram:operate", "sissi:write", "sissi:operate"],
    }),
  })) as never);
}

function svgThumb(bg: string, fg: string, title: string, subtitle: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><rect width="400" height="240" fill="${bg}"/><circle cx="330" cy="56" r="28" fill="${fg}" opacity="0.25"/><text x="24" y="132" font-family="sans-serif" font-size="22" font-weight="bold" fill="${fg}">${title}</text><text x="24" y="164" font-family="sans-serif" font-size="14" fill="${fg}" opacity="0.85">${subtitle}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const MOCK_DISCOVERY = {
  updated_at: "2026-12-02T14:00:00Z",
  services: [
    {
      id: "keskuskirkko-piprogram",
      name: "Keskuskirkko (Pi Program)",
      type: "piprogram",
      venue: "keskuskirkko",
      endpoint_url: "https://media.riihimaenseurakunta.fi/pi/keskuskirkko/canva",
      capabilities: ["slides", "stage_display", "export_target"],
      metadata: {
        export_targets: [
          { id: "piprogram", name: "Keskuskirkko (piProgram)", category: "slides", formats: ["png"], multi_page: true, ingest: { path: "/api/v1/pipgm/items" } },
        ],
      },
    },
    {
      id: "sissi-signage",
      name: "Infonäytöt (Sissi)",
      type: "signage",
      venue: "parish-wide",
      endpoint_url: "https://kehitys.riihimaenseurakunta.fi/sissi",
      capabilities: ["screen_push", "export_target"],
      metadata: {
        export_targets: [
          { id: "aula-1", name: "Keskuskirkon aula", category: "signage", formats: ["png", "mp4"], multi_page: true, ingest: { path: "/api/v1/push" } },
          { id: "kappeli-1", name: "Kappelin aula", category: "signage", formats: ["png"], multi_page: true, ingest: { path: "/api/v1/push" } },
        ],
      },
    },
    {
      id: "sissi-views",
      name: "Verkkonäkymät (Sissi)",
      type: "webview",
      venue: "parish-wide",
      endpoint_url: "https://kehitys.riihimaenseurakunta.fi/sissi",
      capabilities: ["embed", "export_target"],
      metadata: {
        export_targets: [
          { id: "web-main", name: "Etusivun nosto", category: "web", formats: ["png"], multi_page: false, ingest: { path: "/api/v1/push" } },
        ],
      },
    },
    {
      id: "sipsi",
      name: "Esitteiden itsetulostus (Sipsi)",
      type: "print",
      venue: "parish-wide",
      endpoint_url: "https://kehitys.riihimaenseurakunta.fi/sipsi",
      capabilities: ["print_leaflet", "export_target"],
      metadata: {
        export_targets: [
          { id: "sipsi-leaflets", name: "Esitteiden itsetulostus (Sipsi)", category: "print", formats: ["pdf_standard"], document_size: "a4", multi_page: false, ingest: { path: "/api/v1/leaflets" } },
        ],
      },
    },
    {
      id: "valopankki-main",
      name: "Valopankki (Riihimäki)",
      type: "valopankki",
      venue: "parish-wide",
      endpoint_url: "https://kehitys.riihimaenseurakunta.fi/valopankki",
      capabilities: ["asset_library", "media_bank"],
    },
    {
      id: "valopankki-shared",
      name: "Valopankki (Yhteinen kuvapankki)",
      type: "valopankki",
      venue: "parish-wide",
      endpoint_url: "https://valopankki.riihimaenseurakunta.fi",
      capabilities: ["asset_library", "media_bank"],
    },
    {
      id: "anno-api",
      name: "Kirkkovuosi (Anno)",
      type: "anno",
      venue: "parish-wide",
      endpoint_url: "https://kehitys.riihimaenseurakunta.fi/vuosi",
      capabilities: ["church_year"],
    },
    {
      id: "katrina-tunneli",
      name: "Katrina Tapahtumat",
      type: "events",
      venue: "parish-wide",
      endpoint_url: "https://kehitys.riihimaenseurakunta.fi/katrina",
      capabilities: ["events", "calendar"],
    },
  ],
};

const MOCK_VALOPANKKI_BRAND_PRIMARY = {
  id: "brand-riihimaki",
  parishName: "Riihimäen seurakunta",
  parishSlug: "riihimaki",
  colors: [
    { name: "Seurakunnan violetti", hex: "#6D28D9", role: "primary" },
    { name: "Keskuskirkon tiili", hex: "#B45309", role: "secondary" },
    { name: "Messukulta", hex: "#D97706", role: "accent" },
    { name: "Pellavavalkoinen", hex: "#F8FAFC", role: "background" },
  ],
  fonts: [
    { name: "Source Sans 3", family: "Source Sans 3", style: "Regular" },
    { name: "Lora", family: "Lora", style: "SemiBold" },
  ],
  logos: [
    {
      assetId: "vp-3",
      title: "Riihimäen seurakunnan vaakuna (vaalealle)",
      format: "svg",
      mimeType: "image/svg+xml",
      thumbnailUrl: svgThumb("#f1f5f9", "#0f172a", "Riihimäen srk", "Logo · SVG"),
      useUrl: svgThumb("#f1f5f9", "#0f172a", "Riihimäen srk", "Logo"),
    },
    {
      assetId: "vp-logo-dark",
      title: "Riihimäen seurakunnan vaakuna (tummalle)",
      format: "svg",
      mimeType: "image/svg+xml",
      thumbnailUrl: svgThumb("#1e293b", "#f8fafc", "Riihimäen srk", "Logo · Dark"),
      useUrl: svgThumb("#1e293b", "#f8fafc", "Riihimäen srk", "Logo Dark"),
    },
  ],
};

const MOCK_VALOPANKKI_BRAND_SHARED = {
  id: "brand-yhteinen",
  parishName: "Suomen ev.lut. kirkko (Yhteinen kuvapankki)",
  parishSlug: "evl-shared",
  colors: [
    { name: "Kirkon syvänsininen", hex: "#1E3A8A", role: "primary" },
    { name: "Toivon vihreä", hex: "#15803D", role: "secondary" },
    { name: "Lämmin hiekka", hex: "#FDE68A", role: "accent" },
  ],
  fonts: [
    { name: "Inter", family: "Inter", style: "Regular" },
  ],
  logos: [
    {
      assetId: "vps-logo-1",
      title: "Kirkon risti ja liekki -tunnus",
      format: "svg",
      mimeType: "image/svg+xml",
      thumbnailUrl: svgThumb("#eff6ff", "#1e3a8a", "EVL Kirkko", "Yhteinen tunnus"),
      useUrl: svgThumb("#eff6ff", "#1e3a8a", "EVL Kirkko", "Yhteinen tunnus"),
    },
  ],
};

const MOCK_VALOPANKKI_COLLECTIONS_PRIMARY = [
  { id: "col-photos", name: "Valokuvat & Toimintaympäristöt", type: "curated", isPrivate: false, assetCount: 1 },
  { id: "col-church-year", name: "Kirkkovuosi & Liturgia", type: "church_year", isPrivate: false, assetCount: 1 },
  { id: "col-official-logos", name: "Viralliset logot ja tunnukset", type: "brand_kit", isPrivate: false, assetCount: 1 },
  { id: "col-private-drafts", name: "Omat luonnokset & kuvat", type: "personal", isPrivate: true, assetCount: 2 },
];

const MOCK_VALOPANKKI_COLLECTIONS_SHARED = [
  { id: "cols-xmas", name: "Joulun & Diakonian kuvapankki", type: "curated", isPrivate: false, assetCount: 2 },
  { id: "cols-brand", name: "Yhteiset tunnukset", type: "brand_kit", isPrivate: false, assetCount: 1 },
  { id: "cols-private", name: "Omat kokeilut", type: "personal", isPrivate: true, assetCount: 1 },
];

const MOCK_VALOPANKKI_ASSETS_PRIMARY: {
  items: Record<string, unknown>[];
  pagination: { page: number; limit: number; totalItems: number; totalPages: number };
} = {
  items: [
    {
      id: "vp-1",
      title: "Keskuskirkko iltavalaistuksessa",
      kind: "photo",
      format: "jpeg",
      isBrandAsset: false,
      collectionId: "col-photos",
      collectionName: "Valokuvat & Toimintaympäristöt",
      tags: ["Keskuskirkko", "Arkkitehtuuri"],
      usageChannels: ["Print", "Newspaper", "SoMe", "Web"],
      thumbnailUrl: svgThumb("#1e3a5f", "#f8fafc", "Keskuskirkko", "Valokuva · 4000×2667"),
      useUrl: svgThumb("#1e3a5f", "#f8fafc", "Keskuskirkko", "Valokuva"),
      createdAt: "2026-11-18T10:00:00Z",
    },
    {
      id: "vp-2",
      title: "Adventtikynttilät alttarilla",
      kind: "photo",
      format: "png",
      isBrandAsset: false,
      collectionId: "col-church-year",
      collectionName: "Kirkkovuosi & Liturgia",
      tags: ["Kirkkovuosi", "Adventti"],
      usageChannels: ["SoMe", "Info screen", "Web"],
      thumbnailUrl: svgThumb("#5b21b6", "#fef3c7", "Adventti", "Kuva · 1920×1080"),
      useUrl: svgThumb("#5b21b6", "#fef3c7", "Adventti", "Kuva"),
      createdAt: "2026-11-24T12:30:00Z",
    },
    {
      id: "vp-3",
      title: "Seurakunnan vaakuna (vaalealle)",
      kind: "logo",
      format: "svg",
      isBrandAsset: true,
      collectionId: "col-official-logos",
      collectionName: "Viralliset logot ja tunnukset",
      tags: ["Logo", "Brändi"],
      usageChannels: ["Print", "Newspaper", "SoMe", "Brochure"],
      thumbnailUrl: svgThumb("#f1f5f9", "#0f172a", "Riihimäen srk", "Logo · SVG"),
      useUrl: svgThumb("#f1f5f9", "#0f172a", "Riihimäen srk", "Logo"),
      createdAt: "2026-10-01T08:00:00Z",
    },
    {
      id: "vp-4",
      title: "Kesäjuhla taustakuva",
      kind: "graphic",
      format: "png",
      isBrandAsset: true,
      collectionId: "col-private-drafts",
      collectionName: "Omat luonnokset & kuvat",
      isPrivate: true,
      canvaDesignId: "DAFmockKesajuhla1",
      tags: ["Tapahtumat", "Kesä"],
      usageChannels: ["Info screen", "SoMe", "Flyer"],
      thumbnailUrl: svgThumb("#065f46", "#ecfdf5", "Kesäjuhla", "Taustagrafiikka · 1920×1080"),
      useUrl: svgThumb("#065f46", "#ecfdf5", "Kesäjuhla", "Taustagrafiikka"),
      createdAt: "2026-11-10T14:00:00Z",
    },
    {
      id: "vp-5",
      title: "Rippikoululeirin iltanuotio (luonnos)",
      kind: "photo",
      format: "jpeg",
      isBrandAsset: false,
      collectionId: "col-private-drafts",
      collectionName: "Omat luonnokset & kuvat",
      isPrivate: true,
      tags: ["Ripari", "Luonnos"],
      usageChannels: ["SoMe", "Brochure"],
      thumbnailUrl: svgThumb("#9a3412", "#ffedd5", "Ripari", "Yksityinen · JPEG"),
      useUrl: svgThumb("#9a3412", "#ffedd5", "Ripari", "Yksityinen"),
      createdAt: "2026-11-29T18:10:00Z",
    },
  ],
  pagination: { page: 1, limit: 20, totalItems: 5, totalPages: 1 },
};

const MOCK_VALOPANKKI_ASSETS_SHARED: {
  items: Record<string, unknown>[];
  pagination: { page: number; limit: number; totalItems: number; totalPages: number };
} = {
  items: [
    {
      id: "vps-1",
      title: "Kynttilämeri jouluyönä",
      kind: "photo",
      format: "jpeg",
      isBrandAsset: false,
      collectionId: "cols-xmas",
      collectionName: "Joulun & Diakonian kuvapankki",
      tags: ["Joulu", "Tunnelma"],
      usageChannels: ["Newspaper", "Print", "SoMe"],
      thumbnailUrl: svgThumb("#7c2d12", "#fef3c7", "Joulu", "Valokuva · 5472×3648"),
      useUrl: svgThumb("#7c2d12", "#fef3c7", "Joulu", "Valokuva"),
      createdAt: "2026-11-28T09:15:00Z",
    },
    {
      id: "vps-2",
      title: "Kirkon risti ja liekki -tunnus",
      kind: "logo",
      format: "svg",
      isBrandAsset: true,
      collectionId: "cols-brand",
      collectionName: "Yhteiset tunnukset",
      tags: ["Tunnus", "EVL"],
      usageChannels: ["Print", "Newspaper", "Web", "SoMe"],
      thumbnailUrl: svgThumb("#eff6ff", "#1e3a8a", "EVL Kirkko", "Tunnus · SVG"),
      useUrl: svgThumb("#eff6ff", "#1e3a8a", "EVL Kirkko", "Tunnus"),
      createdAt: "2026-09-15T11:00:00Z",
    },
    {
      id: "vps-3",
      title: "Diakonia — Yhdessä arjessa -kuvitus",
      kind: "graphic",
      format: "png",
      isBrandAsset: true,
      collectionId: "cols-xmas",
      collectionName: "Joulun & Diakonian kuvapankki",
      canvaDesignId: "DAFmockDiakonia1",
      tags: ["Diakonia", "Kampanja"],
      usageChannels: ["SoMe", "Brochure", "Info screen"],
      thumbnailUrl: svgThumb("#14532d", "#dcfce7", "Diakonia", "Kuvitus · PNG"),
      useUrl: svgThumb("#14532d", "#dcfce7", "Diakonia", "Kuvitus"),
      createdAt: "2026-11-20T16:45:00Z",
    },
    {
      id: "vps-4",
      title: "Oma sometausta — adventti",
      kind: "graphic",
      format: "png",
      isBrandAsset: false,
      collectionId: "cols-private",
      collectionName: "Omat kokeilut",
      isPrivate: true,
      tags: ["SoMe", "Luonnos"],
      usageChannels: ["SoMe"],
      thumbnailUrl: svgThumb("#4c1d95", "#f3e8ff", "Oma luonnos", "Yksityinen · PNG"),
      useUrl: svgThumb("#4c1d95", "#f3e8ff", "Oma luonnos", "Yksityinen"),
      createdAt: "2026-12-01T10:00:00Z",
    },
  ],
  pagination: { page: 1, limit: 20, totalItems: 4, totalPages: 1 },
};

if (mockMode === "disconnected") {
  (globalThis as Record<string, unknown>).__CANVA_DEV_MOCK_CATALOG__ = {
    design: [
      { key: "pi", symbol: "🖥", label: "Pi Library", count: 0, connected: false },
      { key: "events", symbol: "📅", label: "Events (Katrina)", count: 0, connected: false },
      { key: "anno", symbol: "⛪", label: "Church Year (Anno)", count: 0, connected: false },
      { key: "valopankki", symbol: "🖼", label: "Valopankki", count: 0, connected: false },
    ],
    publish: [
      { key: "pi", symbol: "🖥", label: "Pi Library", count: 0, connected: false },
      { key: "screens", symbol: "📺", label: "Info screens (Sissi)", count: 0, connected: false },
      { key: "views", symbol: "🌐", label: "Web views (Sissi)", count: 0, connected: false },
      { key: "print", symbol: "🖨", label: "Print service (SiPSi)", count: 0, connected: false },
    ],
  };
} else if (mockMode === "connected") {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes("/api/v1/discovery")) {
      const parsed = new URL(url, "https://localhost");
      const typeFilter = parsed.searchParams.get("type");
      const payload = typeFilter
        ? { ...MOCK_DISCOVERY, services: MOCK_DISCOVERY.services.filter((s) => s.type === typeFilter) }
        : MOCK_DISCOVERY;
      return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/api/canva/v1/brand-kit")) {
      const isShared = url.includes("valopankki.riihimaenseurakunta.fi");
      const brand = isShared ? MOCK_VALOPANKKI_BRAND_SHARED : MOCK_VALOPANKKI_BRAND_PRIMARY;
      return new Response(JSON.stringify(brand), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/api/canva/v1/assets/check-usage")) {
      const isShared = url.includes("valopankki.riihimaenseurakunta.fi");
      const source = isShared ? MOCK_VALOPANKKI_ASSETS_SHARED : MOCK_VALOPANKKI_ASSETS_PRIMARY;
      let body: Record<string, unknown> = {};
      try {
        body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      } catch {
        body = {};
      }
      const assetIds = Array.isArray(body.assetIds) ? (body.assetIds as string[]) : [];
      const intendedUsage = String(body.intendedUsage || "print_pdf");
      const results = assetIds.map((assetId) => {
        const item = source.items.find((i) => i.id === assetId);
        if (!item) {
          return {
            assetId,
            title: assetId,
            allowed: false,
            consentWithdrawn: false,
            code: "NOT_FOUND",
            reason: "Asset not found",
          };
        }
        if (item.status === "withdrawn") {
          return {
            assetId,
            title: String(item.title || assetId),
            allowed: false,
            consentWithdrawn: true,
            code: "CONSENT_WITHDRAWN",
            reason: "Consent withdrawn or asset unavailable",
          };
        }
        return {
          assetId,
          title: String(item.title || assetId),
          allowed: true,
          consentWithdrawn: false,
          code: "OK",
          reason: "Allowed",
        };
      });
      const downstreamStop = results.some((r) => r.consentWithdrawn);
      const allowed = results.every((r) => r.allowed);
      return new Response(
        JSON.stringify({
          allowed,
          downstreamStop,
          intendedUsage,
          checkedAt: new Date().toISOString(),
          results,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/api/canva/v1/assets")) {
      const isShared = url.includes("valopankki.riihimaenseurakunta.fi");
      const source = isShared ? MOCK_VALOPANKKI_ASSETS_SHARED : MOCK_VALOPANKKI_ASSETS_PRIMARY;
      if (init?.method === "POST") {
        let body: Record<string, unknown> = {};
        try {
          body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
        } catch {
          body = {};
        }
        const cols = isShared ? MOCK_VALOPANKKI_COLLECTIONS_SHARED : MOCK_VALOPANKKI_COLLECTIONS_PRIMARY;
        const colId = typeof body.collectionId === "string" && body.collectionId ? body.collectionId : cols[0].id;
        const col = cols.find((c) => c.id === colId);
        const mediaType = body.mediaType === "video" ? "video" : "image";
        const newItem = {
          id: `vp-export-${Date.now()}`,
          title: String(body.title || "Canva Export"),
          kind: mediaType === "video" ? "graphic" : "photo",
          format: mediaType === "video" ? "mp4" : "png",
          isBrandAsset: false,
          collectionId: colId,
          collectionName: col?.name || "Canva Exports",
          isPrivate: Boolean(body.isPrivate || col?.isPrivate),
          canvaDesignId: typeof body.canvaDesignId === "string" ? body.canvaDesignId : "DAFmockExported1",
          designerName: typeof body.designerName === "string" ? body.designerName : undefined,
          usesPhotos: Boolean(body.usesPhotos),
          photographer: typeof body.photographerName === "string" ? body.photographerName : undefined,
          usedAssetIds: Array.isArray(body.usedAssetIds) ? (body.usedAssetIds as string[]) : [],
          tags: ["Canva"],
          usageChannels: Array.isArray(body.usageChannels) ? (body.usageChannels as string[]) : ["Print", "SoMe"],
          thumbnailUrl: svgThumb("#312e81", "#e0e7ff", String(body.title || "Canva"), "Exported"),
          useUrl: String(body.fileUrl || svgThumb("#312e81", "#e0e7ff", String(body.title || "Canva"), "Exported")),
          createdAt: new Date().toISOString(),
        };
        source.items.unshift(newItem);
        return new Response(JSON.stringify(newItem), { status: 201, headers: { "Content-Type": "application/json" } });
      }
      const parsed = new URL(url, "https://localhost");
      const q = (parsed.searchParams.get("search") || "").trim().toLowerCase();
      const kind = parsed.searchParams.get("kind") || "";
      const filtered = source.items.filter((item) => {
        if (kind && kind !== "all" && item.kind !== kind) return false;
        if (q) {
          const tags = Array.isArray(item.tags) ? (item.tags as string[]) : [];
          const channels = Array.isArray(item.usageChannels) ? (item.usageChannels as string[]) : [];
          const hay = `${String(item.title ?? "")} ${tags.join(" ")} ${channels.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return new Response(
        JSON.stringify({
          items: filtered,
          pagination: { page: 1, limit: 20, totalItems: filtered.length, totalPages: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/api/canva/v1/collections")) {
      const isShared = url.includes("valopankki.riihimaenseurakunta.fi");
      const collections = isShared
        ? MOCK_VALOPANKKI_COLLECTIONS_SHARED
        : MOCK_VALOPANKKI_COLLECTIONS_PRIMARY;
      return new Response(JSON.stringify({ collections }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/api/v1/events")) {
      return new Response(
        JSON.stringify({
          total: 2,
          items: [
            {
              id: "ev-1",
              title: "1. adventin perhemessu",
              date_display: "Su 30.11.",
              time_display: "10:00",
              venue: "Keskuskirkko",
              category: "Jumalanpalvelukset",
              description_clean: "Tervetuloa koko perheen adventtimessuun Keskuskirkkoon.",
            },
            {
              id: "ev-2",
              title: "Kauneimmat joululaulut",
              date_display: "Ke 3.12.",
              time_display: "18:00",
              venue: "Keskuskirkko",
              category: "Musiikki",
              description_clean: "Perinteinen yhteislauluilta kirkossa.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/api/v1/categories")) {
      return new Response(JSON.stringify({ categories: ["Jumalanpalvelukset", "Musiikki"], main_groups: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/api/v1/venues")) {
      return new Response(JSON.stringify({ venues: [{ id: "v1", name: "Keskuskirkko" }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/sissi/api/v1/screens/")) {
      const id = decodeURIComponent(url.split("/screens/")[1]?.split("?")[0] || "");
      const mockSvg = (label: string, bg: string) =>
        `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${bg}"/><text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`)}`;
      const entriesMap: Record<string, unknown[]> = {
        "aula-1": [
          { entryId: "e1", order: 0, title: "1. adventin messu (Aula)", kind: "image", enabled: true, addedAt: "2026-12-01T10:15:00Z", canvaDesignId: "canva_mock_1", useAt: "2026-11-29", thumbnailUrl: mockSvg("1. adventti", "#4C1D95"), assetUrl: mockSvg("1. adventti", "#4C1D95") },
          { entryId: "e2", order: 1, title: "Kauneimmat joululaulut", kind: "image", enabled: true, addedAt: "2026-12-02T14:30:00Z", useAt: "2026-12-03/2026-12-15", thumbnailUrl: mockSvg("Joululaulut", "#1E3A8A"), assetUrl: mockSvg("Joululaulut", "#1E3A8A") },
        ],
        "kappeli-1": [
          { entryId: "e3", order: 0, title: "Siunauskappelin tiedote", kind: "image", enabled: true, addedAt: "2026-11-28T09:00:00Z", useAt: null, thumbnailUrl: mockSvg("Kappeli", "#065F46"), assetUrl: mockSvg("Kappeli", "#065F46") },
        ],
        "web-main": [
          { entryId: "e4", order: 0, title: "Etusivun adventtinosto", kind: "image", enabled: true, addedAt: "2026-12-01T18:00:00Z", canvaDesignId: "canva_mock_1", useAt: "2026-11-29/2026-12-06", thumbnailUrl: mockSvg("Etusivun nosto", "#7E003E"), assetUrl: mockSvg("Etusivun nosto", "#7E003E") },
        ],
      };
      return new Response(
        JSON.stringify({ screen: { id, name: id === "aula-1" ? "Keskuskirkon aula" : id === "kappeli-1" ? "Kappelin aula" : "Etusivun nosto" }, entries: entriesMap[id] || [] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/sissi/api/v1/screens")) {
      const isView = url.includes("kind=view");
      return new Response(
        JSON.stringify({
          screens: isView
            ? [{ id: "web-main", name: "Etusivun nosto", kind: "view", orientation: "landscape", defaultImageSeconds: 10, maxVideoSeconds: 60, entryCount: 1, playlistVersion: 1 }]
            : [
                { id: "aula-1", name: "Keskuskirkon aula", kind: "screen", orientation: "landscape", defaultImageSeconds: 10, maxVideoSeconds: 60, entryCount: 2, playlistVersion: 1 },
                { id: "kappeli-1", name: "Kappelin aula", kind: "screen", orientation: "vertical", defaultImageSeconds: 10, maxVideoSeconds: 60, entryCount: 1, playlistVersion: 1 },
              ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/sipsi/api/v1/leaflets")) {
      const mockSvg = (label: string, bg: string) =>
        `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="${bg}"/><text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`)}`;
      return new Response(
        JSON.stringify({
          items: [
            { id: "lf-1", title: "Adventin käsiohjelma", description: "1. adventin messu", hasPdf: true, sizeBytes: 245760, pageCount: 4, sides: "two-sided-long-edge", enableOn: "2026-11-29", disableOn: "2026-12-05", isActive: true, designId: "canva_mock_1", thumbnailUrl: mockSvg("Adventti A4", "#6D28D9"), pdfUrl: "/api/v1/leaflets/lf-1/pdf", createdAt: "2026-11-25T10:00:00", updatedAt: "2026-11-25T10:00:00" },
            { id: "lf-2", title: "Kauneimmat joululaulut -vihko", description: "Yhteislauluvihko", hasPdf: true, sizeBytes: 412000, pageCount: 8, sides: "two-sided-short-edge", enableOn: "2026-12-03", disableOn: "2026-12-26", isActive: true, designId: null, thumbnailUrl: mockSvg("Joululaulut", "#1D4ED8"), pdfUrl: "/api/v1/leaflets/lf-2/pdf", createdAt: "2026-11-28T12:00:00", updatedAt: "2026-11-28T12:00:00" },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return origFetch(input, init);
  };
}

function DevRoot() {
  if (view === "publish-settings") {
    return (
      <div style={{ padding: "12px" }}>
        <SettingsUi
          invocationContext={{
            reason: "publish_settings",
            outputType: { id: targetId, displayName: targetId, mediaSlots: [] } as never,
            publishRef: undefined,
          } as never}
          updatePublishSettings={async () => ({ status: "completed" })}
          registerOnContextChange={() => () => {}}
        />
      </div>
    );
  }
  if (view === "publish-preview") {
    return (
      <PreviewUi
        invocationContext={{
          reason: "preview",
          outputType: { id: targetId, displayName: targetId, mediaSlots: [] } as never,
          publishRef: undefined,
          previewMedia: [
            {
              mediaSlotId: "slides",
              previews: [
                {
                  id: "p1",
                  kind: "image",
                  format: "png",
                  status: "ready",
                  url: svgThumb("#0f172a", "#f8fafc", "Sivu 1 — Esite", "Keskuskirkko"),
                  widthPx: 1240,
                  heightPx: 1754,
                },
              ],
            },
          ],
        } as never}
        registerOnPreviewChange={() => () => {}}
        requestPreviewUpgrade={async () => ({ status: "completed" }) as never}
      />
    );
  }
  return (
    <App
      initialCollection={tab === "settings" ? "kirkkovuosi" : tab}
      initialShowSettings={tab === "settings"}
    />
  );
}

createRoot(document.getElementById("root") ?? document.body).render(
  <TestAppI18nProvider>
    <TestAppUiProvider>
      <DevRoot />
    </TestAppUiProvider>
  </TestAppI18nProvider>,
);
