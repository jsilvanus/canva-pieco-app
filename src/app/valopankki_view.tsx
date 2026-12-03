import { useCallback, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import {
  Alert,
  Badge,
  Box,
  Button,
  Column,
  Columns,
  FormField,
  Rows,
  SegmentedControl,
  Select,
  Switch,
  Text,
  TextInput,
  Title,
} from "@canva/app-ui-kit";
import { CONFIG } from "../config.mjs";
import {
  getCurrentDesignId,
  getDesignTitle,
  importCanvaDesignIntoDesign,
  inspectCurrentDesignElements,
  insertColorSwatchIntoDesign,
  getCanvaBrandKitPalettes,
  openExternalUrl,
} from "../services/canva-sdk.mjs";
import type { CanvaBrandPalette } from "../services/canva-sdk.d.mts";
import { listValopankkiInstances } from "../services/pi-discovery.mjs";
import type { ValopankkiInstance } from "../services/pi-discovery.d.mts";
import {
  checkValopankkiUsageAllowed,
  clearAssetsUsedInDesign,
  getTrackedDesignAssets,
  getValopankkiBrandKit,
  insertValopankkiAssetIntoDesign,
  listValopankkiCollections,
  removeAssetFromDesign,
  reportValopankkiExport,
  searchValopankkiAssets,
} from "../services/valopankki-api.mjs";
import type {
  TrackedDesignAsset,
  ValopankkiAssetKind,
  ValopankkiAssetSummary,
  ValopankkiBrandKit,
  ValopankkiCollection,
  ValopankkiUsageCheckResponse,
} from "../services/valopankki-api.d.mts";
import { DateFilterButton } from "./date_filter_button";
import { EMPTY_DATE_FILTER, isDateFilterActive, matchesDateFilter } from "./date_filter_utils.mjs";
import type { DateTimeFilter } from "./date_filter_utils.d.mts";
import type { NoticeTone } from "./types";

type Props = {
  notify: (msg: string, tone?: NoticeTone) => void;
};

export function ValopankkiView({ notify }: Props) {
  const intl = useIntl();
  const [tab, setTab] = useState<"brand" | "assets" | "usage">("brand");
  const [brandKit, setBrandKit] = useState<ValopankkiBrandKit | null>(null);
  const [loadingBrand, setLoadingBrand] = useState<boolean>(false);

  // Asset search state
  const [search, setSearch] = useState<string>("");
  const [kindFilter, setKindFilter] = useState<ValopankkiAssetKind | "all">("all");
  const [dateFilter, setDateFilter] = useState<DateTimeFilter>(EMPTY_DATE_FILTER);
  const [assets, setAssets] = useState<ValopankkiAssetSummary[]>([]);
  const [collections, setCollections] = useState<ValopankkiCollection[]>([]);
  const [loadingAssets, setLoadingAssets] = useState<boolean>(false);
  const [insertingId, setInsertingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "thumbnails">("cards");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const toggleGroup = (key: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  // Usage tracking & print reporting state
  const [currentDesignId, setCurrentDesignId] = useState<string | null>(null);
  const [currentDesignTitle, setCurrentDesignTitle] = useState<string>("");
  const [trackedAssets, setTrackedAssets] = useState<TrackedDesignAsset[]>([]);
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const [canvasElements, setCanvasElements] = useState<{
    supported: boolean;
    totalElements: number;
    imageCount: number;
    textCount: number;
  } | null>(null);
  const [exportTarget, setExportTarget] = useState<string>("print_pdf");
  const [usageNotes, setUsageNotes] = useState<string>("");
  const [reportingUsage, setReportingUsage] = useState<boolean>(false);
  const [checkingUsage, setCheckingUsage] = useState<boolean>(false);
  const [usageCheckResult, setUsageCheckResult] = useState<ValopankkiUsageCheckResponse | null>(null);
  const [inspectingCanvas, setInspectingCanvas] = useState<boolean>(false);
  const [lastReported, setLastReported] = useState<{ count: number; target: string; time: string } | null>(null);

  // Canva Brand Kit Palettes state
  const [brandPalettes, setBrandPalettes] = useState<CanvaBrandPalette[]>([]);
  const [loadingPalettes, setLoadingPalettes] = useState<boolean>(false);

  // Multi-Valopankki discovery
  const [instances, setInstances] = useState<ValopankkiInstance[]>([]);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>("primary");

  useEffect(() => {
    if (tab === "brand") {
      setLoadingPalettes(true);
      void getCanvaBrandKitPalettes()
        .then((palettes) => setBrandPalettes(palettes))
        .catch(() => setBrandPalettes([]))
        .finally(() => setLoadingPalettes(false));
    }
  }, [tab]);

  useEffect(() => {
    void listValopankkiInstances().then((list) => {
      setInstances(list);
      if (list.length > 0 && !list.some((i) => i.id === selectedInstanceId)) {
        setSelectedInstanceId(list[0].id);
      }
    });
  }, [selectedInstanceId]);

  const activeInstance = instances.find((i) => i.id === selectedInstanceId) || instances[0];
  const activeValopankkiUrl = activeInstance?.endpoint_url || activeInstance?.url || CONFIG.valopankkiUrl;

  // Load Brand Kit for active Valopankki
  useEffect(() => {
    let active = true;
    setLoadingBrand(true);
    void getValopankkiBrandKit({ valopankkiUrl: activeValopankkiUrl })
      .then((kit) => {
        if (active) setBrandKit(kit);
      })
      .catch(() => {
        if (active) setBrandKit(null);
      })
      .finally(() => {
        if (active) setLoadingBrand(false);
      });
    void listValopankkiCollections({ valopankkiUrl: activeValopankkiUrl })
      .then((cols) => {
        if (active) setCollections(cols);
      })
      .catch(() => {
        if (active) setCollections([]);
      });
    return () => {
      active = false;
    };
  }, [activeValopankkiUrl]);

  // Search Assets for active Valopankki
  const performSearch = useCallback(async () => {
    setLoadingAssets(true);
    try {
      const res = await searchValopankkiAssets({
        search,
        kind: kindFilter,
        limit: 24,
        valopankkiUrl: activeValopankkiUrl,
      });
      setAssets(res.items);
    } catch {
      setAssets([]);
    } finally {
      setLoadingAssets(false);
    }
  }, [search, kindFilter, activeValopankkiUrl]);

  useEffect(() => {
    if (tab === "assets") {
      void performSearch();
    }
  }, [tab, performSearch]);

  // Refresh Usage Data (Design ID, title, canvas elements, tracked assets)
  const refreshUsageData = useCallback(async () => {
    setInspectingCanvas(true);
    try {
      const [did, title, canvas] = await Promise.all([
        getCurrentDesignId(),
        getDesignTitle(),
        inspectCurrentDesignElements(),
      ]);
      setCurrentDesignId(did);
      setCurrentDesignTitle(title);
      setCanvasElements(canvas);

      if (did) {
        const items = getTrackedDesignAssets(did);
        setTrackedAssets(items);
        setSelectedAssetIds(items.map((a) => a.id));
      } else {
        setTrackedAssets([]);
        setSelectedAssetIds([]);
      }
    } finally {
      setInspectingCanvas(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "usage") {
      void refreshUsageData();
    }
  }, [tab, refreshUsageData]);

  const toggleAssetSelected = (id: string) => {
    setSelectedAssetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRemoveTrackedAsset = (assetId: string) => {
    if (!currentDesignId) return;
    removeAssetFromDesign(currentDesignId, assetId);
    setTrackedAssets((prev) => prev.filter((a) => a.id !== assetId));
    setSelectedAssetIds((prev) => prev.filter((id) => id !== assetId));
    notify(
      intl.formatMessage({
        defaultMessage: "Asset removed from design tracking.",
        description: "Notice on asset untracked",
      }),
      "info"
    );
  };

  const handleClearAllTracking = () => {
    if (!currentDesignId) return;
    clearAssetsUsedInDesign(currentDesignId);
    setTrackedAssets([]);
    setSelectedAssetIds([]);
    notify(
      intl.formatMessage({
        defaultMessage: "Design tracking cleared.",
        description: "Notice on tracking cleared",
      }),
      "info"
    );
  };

  const handleCheckUsage = async () => {
    if (selectedAssetIds.length === 0) {
      notify(intl.formatMessage({ defaultMessage: "Select at least one asset to check.", description: "Warn when no assets selected for usage check" }), "warn");
      return;
    }
    setCheckingUsage(true);
    setUsageCheckResult(null);
    try {
      const res = await checkValopankkiUsageAllowed(
        {
          assetIds: selectedAssetIds,
          intendedUsage: exportTarget,
          canvaDesignId: currentDesignId || undefined,
        },
        { valopankkiUrl: activeValopankkiUrl },
      );
      setUsageCheckResult(res);
      if (res.downstreamStop || !res.allowed) {
        notify(
          intl.formatMessage({
            defaultMessage: "Usage check failed: consent withdrawn or intended usage not allowed.",
            description: "Notice when usage check blocks usage",
          }),
          "critical",
        );
      } else {
        notify(
          intl.formatMessage({
            defaultMessage: "All selected assets are allowed for this usage.",
            description: "Notice when usage check passes",
          }),
          "positive",
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "critical");
    } finally {
      setCheckingUsage(false);
    }
  };

  const handleReportUsage = async () => {
    if (!currentDesignId) {
      notify(
        intl.formatMessage({
          defaultMessage: "No active Canva design ID.",
          description: "Error no design ID",
        }),
        "critical"
      );
      return;
    }
    if (selectedAssetIds.length === 0) {
      notify(
        intl.formatMessage({
          defaultMessage: "Select at least one asset to report.",
          description: "Error no assets selected",
        }),
        "critical"
      );
      return;
    }

    setReportingUsage(true);
    try {
      const res = await reportValopankkiExport(
        {
          canvaDesignId: currentDesignId,
          canvaDesignTitle: [currentDesignTitle, usageNotes].filter(Boolean).join(" — ") || undefined,
          exportTarget,
          assetIds: selectedAssetIds,
        },
        { valopankkiUrl: activeValopankkiUrl }
      );

      const count = res.recorded || selectedAssetIds.length;
      setLastReported({
        count,
        target: exportTarget,
        time: new Date().toLocaleTimeString(),
      });

      notify(
        intl.formatMessage(
          {
            defaultMessage: "Reported usage for {count} asset(s) to Valopankki.",
            description: "Notice on successful usage report",
          },
          { count }
        ),
        "positive"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "critical");
    } finally {
      setReportingUsage(false);
    }
  };

  const handleInsertColor = async (hex: string, label: string) => {
    try {
      await insertColorSwatchIntoDesign({ hex, label });
      notify(
        intl.formatMessage({
          defaultMessage: "Inserted color swatch.",
          description: "Notice on inserting color swatch",
        }),
        "positive"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "critical");
    }
  };

  const handleInsertAsset = async (asset: ValopankkiAssetSummary) => {
    setInsertingId(asset.id);
    try {
      const designId = await getCurrentDesignId();
      await insertValopankkiAssetIntoDesign(
        asset,
        { designId: designId || undefined, title: asset.title },
        { valopankkiUrl: activeValopankkiUrl }
      );
      notify(
        intl.formatMessage({
          defaultMessage: "Added to design.",
          description: "Notice on asset insert",
        }),
        "positive"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "critical");
    } finally {
      setInsertingId(null);
    }
  };

  const handleImportCanvaDesign = async (designId: string, title: string) => {
    try {
      const res = await importCanvaDesignIntoDesign({ designId, title });
      if (res.status === "completed" || res.status === "simulated") {
        notify(
          intl.formatMessage({
            defaultMessage: "Placed Canva design into current design.",
            description: "Notice on importing Canva design",
          }),
          "positive",
        );
      } else {
        notify(
          intl.formatMessage({
            defaultMessage: "Could not place Canva design.",
            description: "Notice when importing Canva design fails",
          }),
          "warn",
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "critical");
    }
  };

  const handleOpenOriginalInCanva = async (designId: string) => {
    const url = `https://www.canva.com/design/${encodeURIComponent(designId)}/edit`;
    const opened = await openExternalUrl(url);
    if (opened) {
      notify(
        intl.formatMessage({
          defaultMessage: "Opened original Canva design in new tab.",
          description: "Notice when opening Canva design",
        }),
        "positive",
      );
    } else {
      notify(
        intl.formatMessage({
          defaultMessage: "Could not open Canva design URL.",
          description: "Notice when opening Canva design fails",
        }),
        "warn",
      );
    }
  };

  const instanceOptions = (
    instances.length > 0
      ? instances
      : [{ id: "primary", name: intl.formatMessage({ defaultMessage: "Valopankki", description: "Default Valopankki name" }), venue: "" }]
  ).map((inst) => ({
    value: inst.id,
    label: inst.venue
      ? intl.formatMessage(
          { defaultMessage: "{name} ({venue})", description: "Valopankki instance option with venue" },
          { name: inst.name, venue: inst.venue }
        )
      : inst.name,
  }));

  return (
    <Rows spacing="2u">
      {/* Header Banner with Repository Dropdown */}
      <Box padding="1.5u" background="neutralSubtle">
        <Columns spacing="1u" alignY="center">
          <Column width="content">
            <Title size="small">
              {intl.formatMessage({ defaultMessage: "Kirjasto", description: "Valopankki header" })}
            </Title>
          </Column>
          <Column>
            <Select
              stretch
              value={selectedInstanceId}
              onChange={setSelectedInstanceId}
              options={instanceOptions}
            />
          </Column>
        </Columns>
      </Box>

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          {
            value: "brand",
            label: intl.formatMessage({ defaultMessage: "Brand", description: "Brand tab label" }),
          },
          {
            value: "assets",
            label: intl.formatMessage({ defaultMessage: "Assets", description: "Assets tab label" }),
          },
          {
            value: "usage",
            label: intl.formatMessage({ defaultMessage: "Report", description: "Usage tab label" }),
          },
        ]}
      />

      {tab === "brand" && (
        <Rows spacing="1.5u">
          {brandKit && (
            <Text size="small">
              <strong>{brandKit.parishName}</strong>
            </Text>
          )}

          {brandKit?.colors && brandKit.colors.length > 0 && (() => {
            const isCollapsed = Boolean(collapsedGroups["brand:valopankki-colors"]);
            const chevron = isCollapsed ? "\u25B8" : "\u25BE";
            return (
              <Rows spacing="1u">
                <Columns spacing="0.5u" alignY="center">
                  <Column>
                    <Button variant="tertiary" size="small" onClick={() => toggleGroup("brand:valopankki-colors")}>
                      {intl.formatMessage(
                        { defaultMessage: "{chevron} Valopankki Brand Colors ({count})", description: "Collapsible Valopankki brand colors header" },
                        { chevron, count: brandKit.colors.length },
                      )}
                    </Button>
                  </Column>
                </Columns>
                {!isCollapsed && brandKit.colors.map((color) => (
                  <Box key={`${color.role}-${color.hex}`} padding="1u" background="neutralSubtle">
                    <Columns spacing="1u" alignY="center">
                      <Column width="content">
                        <div
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 4,
                            backgroundColor: color.hex,
                            border: "1px solid rgba(0,0,0,0.15)",
                          }}
                        />
                      </Column>
                      <Column>
                        <Title size="small">{color.name}</Title>
                        <Text size="xsmall" tone="tertiary">
                          {intl.formatMessage(
                            { defaultMessage: "{hex} • {role}", description: "Brand color hex and role" },
                            { hex: color.hex, role: color.role }
                          )}
                        </Text>
                      </Column>
                      <Column width="content">
                        <Button variant="tertiary" size="small" onClick={() => void handleInsertColor(color.hex, color.name)}>
                          {intl.formatMessage({ defaultMessage: "Insert", description: "Insert color swatch" })}
                        </Button>
                      </Column>
                    </Columns>
                  </Box>
                ))}
              </Rows>
            );
          })()}

          {(() => {
            const isCollapsed = Boolean(collapsedGroups["brand:canva-colors"]);
            const chevron = isCollapsed ? "\u25B8" : "\u25BE";
            const totalCanvaColors = brandPalettes.reduce((sum, p) => sum + p.colors.length, 0);
            return (
              <Rows spacing="1u">
                <Columns spacing="0.5u" alignY="center">
                  <Column>
                    <Button variant="tertiary" size="small" onClick={() => toggleGroup("brand:canva-colors")}>
                      {intl.formatMessage(
                        { defaultMessage: "{chevron} Canva Brand Kit Colors ({count})", description: "Collapsible Canva Brand Kit colors header" },
                        { chevron, count: totalCanvaColors },
                      )}
                    </Button>
                  </Column>
                </Columns>
                {!isCollapsed && (
                  loadingPalettes ? (
                    <Text size="xsmall" tone="secondary">
                      {intl.formatMessage({ defaultMessage: "Loading Brand Kit colors…", description: "Loading indicator for brand palettes" })}
                    </Text>
                  ) : brandPalettes.length > 0 ? (
                    <Rows spacing="1.5u">
                      {brandPalettes.map((palette, pIdx) => (
                        <Rows key={palette.name || pIdx} spacing="1u">
                          {palette.name && (
                            <Text size="xsmall" tone="secondary">
                              {palette.name}
                            </Text>
                          )}
                          {palette.colors.map((color) => (
                            <Box key={color.hex} padding="1u" background="neutralSubtle">
                              <Columns spacing="1u" alignY="center">
                                <Column width="content">
                                  <div
                                    style={{
                                      width: 24,
                                      height: 24,
                                      borderRadius: 4,
                                      backgroundColor: color.hex,
                                      border: "1px solid rgba(0,0,0,0.15)",
                                    }}
                                  />
                                </Column>
                                <Column>
                                  <Title size="small">{color.name}</Title>
                                  <Text size="xsmall" tone="tertiary">{color.hex}</Text>
                                </Column>
                                <Column width="content">
                                  <Button variant="tertiary" size="small" onClick={() => void handleInsertColor(color.hex, color.name)}>
                                    {intl.formatMessage({ defaultMessage: "Insert", description: "Insert color swatch" })}
                                  </Button>
                                </Column>
                              </Columns>
                            </Box>
                          ))}
                        </Rows>
                      ))}
                    </Rows>
                  ) : (
                    <Alert tone="info">
                      {intl.formatMessage({
                        defaultMessage: "No Canva Brand Kit palettes found. Configure your team's Brand Kit in Canva to see your brand colors here.",
                        description: "Notice when Canva Brand Kit has no palettes",
                      })}
                    </Alert>
                  )
                )}
              </Rows>
            );
          })()}

          {brandKit?.logos && brandKit.logos.length > 0 && (() => {
            const isCollapsed = Boolean(collapsedGroups["brand:official-logos"]);
            const chevron = isCollapsed ? "\u25B8" : "\u25BE";
            return (
              <Rows spacing="1u">
                <Columns spacing="0.5u" alignY="center">
                  <Column>
                    <Button variant="tertiary" size="small" onClick={() => toggleGroup("brand:official-logos")}>
                      {intl.formatMessage(
                        { defaultMessage: "{chevron} Official Logos ({count})", description: "Collapsible official logos header" },
                        { chevron, count: brandKit.logos.length },
                      )}
                    </Button>
                  </Column>
                </Columns>
                {!isCollapsed && brandKit.logos.map((logo) => (
                  <Box key={logo.assetId} padding="1u" background="neutralSubtle">
                    <Columns spacing="1u" alignY="center">
                      <Column width="content">
                        <div
                          style={{
                            width: 48,
                            height: 32,
                            backgroundImage: `url(${logo.thumbnailUrl})`,
                            backgroundSize: "contain",
                            backgroundRepeat: "no-repeat",
                            backgroundPosition: "center",
                          }}
                        />
                      </Column>
                      <Column>
                        <Title size="small">{logo.title}</Title>
                        <Text size="xsmall" tone="tertiary">{logo.format.toUpperCase()}</Text>
                      </Column>
                      <Column width="content">
                        <Button
                          variant="tertiary"
                          size="small"
                          onClick={() => void handleInsertAsset({
                            id: logo.assetId,
                            title: logo.title,
                            kind: "logo",
                            format: logo.format,
                            mimeType: logo.mimeType,
                            isBrandAsset: true,
                            width: null,
                            height: null,
                            aspectRatio: null,
                            tags: ["logo"],
                            dominantColors: [],
                            thumbnailUrl: logo.thumbnailUrl,
                            useUrl: logo.useUrl,
                            createdAt: "",
                          })}
                        >
                          {intl.formatMessage({ defaultMessage: "Insert", description: "Insert logo" })}
                        </Button>
                      </Column>
                    </Columns>
                  </Box>
                ))}
              </Rows>
            );
          })()}

          {!brandKit && !loadingBrand && (
            <Alert tone="info">
              {intl.formatMessage({
                defaultMessage: "Connected to offline brand kit. Configure Valopankki URL in Settings or through Tunnus Discovery for live sync.",
                description: "Offline brand kit notice",
              })}
            </Alert>
          )}
        </Rows>
      )}

      {tab === "assets" && (
        <Rows spacing="1.5u">
          <Columns spacing="1u" alignY="end">
            <Column>
              <FormField
                label={intl.formatMessage({ defaultMessage: "Search assets", description: "Search label" })}
                value={search}
                control={(props) => (
                  <TextInput
                    {...props}
                    onChange={setSearch}
                    placeholder={intl.formatMessage({ defaultMessage: "e.g. risti, leipä, pääsiäinen...", description: "Search placeholder" })}
                  />
                )}
              />
            </Column>
            <Column width="content">
              <FormField
                label={intl.formatMessage({ defaultMessage: "Kind", description: "Kind filter label" })}
                value={kindFilter}
                control={(props) => (
                  <Select
                    {...props}
                    onChange={(val) => setKindFilter(val as ValopankkiAssetKind | "all")}
                    options={[
                      { value: "all", label: intl.formatMessage({ defaultMessage: "All", description: "All kinds" }) },
                      { value: "symbol", label: intl.formatMessage({ defaultMessage: "Symbols", description: "Symbols" }) },
                      { value: "graphic", label: intl.formatMessage({ defaultMessage: "Graphics", description: "Graphics" }) },
                      { value: "logo", label: intl.formatMessage({ defaultMessage: "Logos", description: "Logos" }) },
                      { value: "photo", label: intl.formatMessage({ defaultMessage: "Photos", description: "Photos" }) },
                    ]}
                  />
                )}
              />
            </Column>
            <Column width="content">
              <DateFilterButton value={dateFilter} onChange={setDateFilter} showPermanents={false} />
            </Column>
          </Columns>

          <Columns spacing="1u" alignY="center">
            <Column>
              <Button variant="secondary" size="small" onClick={() => void performSearch()} loading={loadingAssets} stretch>
                {intl.formatMessage({ defaultMessage: "Search", description: "Search button" })}
              </Button>
            </Column>
            <Column width="content">
              <Button
                variant="secondary"
                size="small"
                onClick={() => setViewMode((m) => (m === "cards" ? "thumbnails" : "cards"))}
              >
                {viewMode === "cards"
                  ? intl.formatMessage({ defaultMessage: "Thumbs", description: "Switch to thumbnails view" })
                  : intl.formatMessage({ defaultMessage: "Cards", description: "Switch to cards view" })}
              </Button>
            </Column>
          </Columns>

          {assets.length === 0 && !loadingAssets && (
            <Alert tone="info">
              {intl.formatMessage({
                defaultMessage: "No assets found. Connect Valopankki or adjust your search.",
                description: "Empty assets notice",
              })}
            </Alert>
          )}

          {assets.length > 0 && (() => {
            const filtered = assets.filter((asset) => {
              if (!isDateFilterActive(dateFilter)) return true;
              const assetRecord = asset as unknown as { createdAt?: string; updatedAt?: string };
              return matchesDateFilter(assetRecord.createdAt || assetRecord.updatedAt || null, dateFilter);
            });
            const collectionMap = new Map<string, ValopankkiCollection>();
            for (const c of collections) {
              collectionMap.set(c.id, c);
            }
            const unassignedLabel = intl.formatMessage({ defaultMessage: "Other assets", description: "Fallback collection name" });
            const groupsMap = new Map<string, { label: string; isPrivate: boolean; items: ValopankkiAssetSummary[] }>();
            for (const asset of filtered) {
              const colId = asset.collectionId || asset.collectionName || "__other__";
              const colMeta = asset.collectionId ? collectionMap.get(asset.collectionId) : undefined;
              const label = colMeta?.name || asset.collectionName || unassignedLabel;
              const isPrivate = Boolean(
                asset.isPrivate ||
                colMeta?.isPrivate ||
                colMeta?.type === "personal" ||
                colMeta?.type === "private",
              );
              const existing = groupsMap.get(colId);
              if (existing) {
                existing.items.push(asset);
                if (isPrivate) existing.isPrivate = true;
              } else {
                groupsMap.set(colId, { label, isPrivate, items: [asset] });
              }
            }
            const groups = Array.from(groupsMap.entries()).map(([colId, group]) => ({
              key: `assets:col:${colId}`,
              label: group.label,
              isPrivate: group.isPrivate,
              items: group.items,
            }));

            return (
              <Rows spacing="1.5u">
                {groups.map((group) => {
                  const isCollapsed = Boolean(collapsedGroups[group.key]);
                  const chevron = isCollapsed ? "\u25B8" : "\u25BE";
                  const groupBody = (
                    <>
                      {!isCollapsed && viewMode === "thumbnails" && (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                            gap: "8px",
                          }}
                        >
                          {group.items.map((asset) => {
                            const canvaDesignId = asset.canvaDesignId || asset.canva?.designId;
                            const hasCanvaId = Boolean(canvaDesignId && /^[a-zA-Z0-9_-]{3,64}$/.test(canvaDesignId));
                            return (
                              <div
                                key={asset.id}
                                style={{
                                  borderRadius: "10px",
                                  border: "1px solid rgba(0,0,0,0.1)",
                                  overflow: "hidden",
                                  backgroundColor: "#f3f4f6",
                                  padding: "6px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "6px",
                                }}
                              >
                                <div
                                  style={{
                                    width: "100%",
                                    aspectRatio: "16 / 10",
                                    borderRadius: 6,
                                    backgroundImage: `url(${asset.thumbnailUrl})`,
                                    backgroundSize: "cover",
                                    backgroundPosition: "center",
                                    backgroundColor: "#e5e7eb",
                                  }}
                                />
                                <Text size="xsmall" lineClamp={1}>
                                  <strong>{asset.title}</strong>
                                </Text>
                                <Columns spacing="0.5u" alignY="center">
                                  <Column>
                                    <Text size="xsmall" tone="tertiary" lineClamp={1}>
                                      {asset.format.toUpperCase()}
                                    </Text>
                                  </Column>
                                  <Column width="content">
                                    <Button
                                      variant="secondary"
                                      size="small"
                                      loading={insertingId === asset.id}
                                      disabled={Boolean(insertingId)}
                                      onClick={() => void handleInsertAsset(asset)}
                                    >
                                      {intl.formatMessage({ defaultMessage: "Add", description: "Add asset to canvas" })}
                                    </Button>
                                  </Column>
                                </Columns>
                                {hasCanvaId && canvaDesignId && (
                                  <Columns spacing="0.5u" alignY="center">
                                    <Column>
                                      <Button
                                        variant="tertiary"
                                        size="small"
                                        stretch
                                        onClick={() => void handleImportCanvaDesign(canvaDesignId, asset.title)}
                                      >
                                        {intl.formatMessage({ defaultMessage: "Import (C)", description: "Import linked Canva design" })}
                                      </Button>
                                    </Column>
                                    <Column>
                                      <Button
                                        variant="tertiary"
                                        size="small"
                                        stretch
                                        onClick={() => void handleOpenOriginalInCanva(canvaDesignId)}
                                      >
                                        {intl.formatMessage({ defaultMessage: "Open (C)", description: "Open original design in Canva" })}
                                      </Button>
                                    </Column>
                                  </Columns>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {!isCollapsed && viewMode === "cards" && group.items.map((asset) => {
                        const canvaDesignId = asset.canvaDesignId || asset.canva?.designId;
                        const hasCanvaId = Boolean(canvaDesignId && /^[a-zA-Z0-9_-]{3,64}$/.test(canvaDesignId));
                        return (
                          <Box key={asset.id} padding="1.5u" background="neutralSubtle">
                            <Rows spacing="1u">
                              <Columns spacing="1u" alignY="center">
                                <Column width="content">
                                  <div
                                    style={{
                                      width: 52,
                                      height: 36,
                                      borderRadius: 6,
                                      backgroundImage: `url(${asset.thumbnailUrl})`,
                                      backgroundSize: "cover",
                                      backgroundPosition: "center",
                                      backgroundColor: "#e5e7eb",
                                      border: "1px solid rgba(0, 0, 0, 0.08)",
                                      flexShrink: 0,
                                    }}
                                  />
                                </Column>
                                <Column>
                                  <Rows spacing="0.5u">
                                    <Columns spacing="1u" alignY="center">
                                      <Column>
                                        <Title size="small">{asset.title}</Title>
                                      </Column>
                                      <Column width="content">
                                        <Badge tone="contrast" text={asset.format.toUpperCase()} />
                                      </Column>
                                      {asset.isBrandAsset && (
                                        <Column width="content">
                                          <Badge tone="positive" text={intl.formatMessage({ defaultMessage: "Brand", description: "Brand badge" })} />
                                        </Column>
                                      )}
                                    </Columns>
                                    <Text size="xsmall" tone="tertiary">
                                      {hasCanvaId && canvaDesignId
                                        ? intl.formatMessage(
                                            { defaultMessage: "ID: {id} • Canva: {designId}", description: "Asset ID and Canva ID metadata" },
                                            { id: asset.id, designId: canvaDesignId },
                                          )
                                        : intl.formatMessage(
                                            { defaultMessage: "ID: {id}", description: "Asset ID metadata" },
                                            { id: asset.id },
                                          )}
                                    </Text>
                                  </Rows>
                                </Column>
                              </Columns>
                              {(asset.usageChannels ?? asset.tags ?? []).length > 0 && (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                                  {(asset.usageChannels ?? asset.tags ?? []).map((channel) => (
                                    <Badge key={channel} tone="info" text={channel} />
                                  ))}
                                </div>
                              )}
                              <Columns spacing="1u" alignY="center">
                                <Column>
                                  <Button
                                    variant="secondary"
                                    size="small"
                                    stretch
                                    loading={insertingId === asset.id}
                                    disabled={Boolean(insertingId)}
                                    onClick={() => void handleInsertAsset(asset)}
                                  >
                                    {intl.formatMessage({ defaultMessage: "Add", description: "Add asset to canvas" })}
                                  </Button>
                                </Column>
                                {hasCanvaId && canvaDesignId && (
                                  <>
                                    <Column>
                                      <Button
                                        variant="secondary"
                                        size="small"
                                        stretch
                                        onClick={() => void handleImportCanvaDesign(canvaDesignId, asset.title)}
                                      >
                                        {intl.formatMessage({ defaultMessage: "Import (C)", description: "Import linked Canva design" })}
                                      </Button>
                                    </Column>
                                    <Column>
                                      <Button
                                        variant="tertiary"
                                        size="small"
                                        stretch
                                        onClick={() => void handleOpenOriginalInCanva(canvaDesignId)}
                                      >
                                        {intl.formatMessage({ defaultMessage: "Open (C)", description: "Open original design in Canva" })}
                                      </Button>
                                    </Column>
                                  </>
                                )}
                              </Columns>
                            </Rows>
                          </Box>
                        );
                      })}
                    </>
                  );
                  return (
                    <Rows key={group.key} spacing="1u">
                      <Columns spacing="0.5u" alignY="center">
                        <Column>
                          <Button variant="tertiary" size="small" onClick={() => toggleGroup(group.key)}>
                            {intl.formatMessage(
                              { defaultMessage: "{chevron} {label} ({count})", description: "Collapsible asset group header" },
                              { chevron, label: group.label, count: group.items.length },
                            )}
                          </Button>
                        </Column>
                        {group.isPrivate && (
                          <Column width="content">
                            <Badge
                              tone="critical"
                              text={intl.formatMessage({ defaultMessage: "Yksityinen", description: "Private collection badge" })}
                            />
                          </Column>
                        )}
                      </Columns>
                      {!isCollapsed && (
                        group.isPrivate ? (
                          <div
                            style={{
                              backgroundColor: "rgba(217, 45, 32, 0.05)",
                              borderLeft: "3px solid #D92D20",
                              borderRadius: "8px",
                              padding: "6px",
                            }}
                          >
                            <Rows spacing="1u">{groupBody}</Rows>
                          </div>
                        ) : (
                          groupBody
                        )
                      )}
                    </Rows>
                  );
                })}
              </Rows>
            );
          })()}
        </Rows>
      )}

      {tab === "usage" && (
        <Rows spacing="1.5u">
          <Alert tone="info">
            {intl.formatMessage({
              defaultMessage: "When printing or exporting as PDF via Canva's native Share menu, use this tool to confirm which Valopankki assets are present and log their publication in Valopankki's audit registry.",
              description: "Usage report info alert",
            })}
          </Alert>

          {/* Canvas & Design Info Box */}
          <Box padding="1u" background="neutralSubtle">
            <Rows spacing="0.5u">
              <Columns spacing="1u" alignY="center">
                <Column>
                  <Text size="small">
                    <strong>
                      {currentDesignTitle
                        ? currentDesignTitle
                        : intl.formatMessage({ defaultMessage: "Current Canva Design", description: "Default design title label" })}
                    </strong>
                  </Text>
                  {currentDesignId && (
                    <Text size="xsmall" tone="tertiary">
                      {intl.formatMessage(
                        { defaultMessage: "Design ID: {id}", description: "Design ID label" },
                        { id: currentDesignId }
                      )}
                    </Text>
                  )}
                </Column>
                <Column width="content">
                  <Button
                    variant="tertiary"
                    size="small"
                    loading={inspectingCanvas}
                    onClick={() => void refreshUsageData()}
                  >
                    {intl.formatMessage({ defaultMessage: "Refresh canvas", description: "Refresh canvas button" })}
                  </Button>
                </Column>
              </Columns>

              {canvasElements && (
                <Columns spacing="0.5u" alignY="center">
                  <Column width="content">
                    <Badge
                      tone={canvasElements.imageCount > 0 ? "positive" : "contrast"}
                      text={intl.formatMessage(
                        { defaultMessage: "{count} image element(s) on canvas", description: "Canvas image elements count" },
                        { count: canvasElements.imageCount }
                      )}
                    />
                  </Column>
                  <Column width="content">
                    <Badge
                      tone="contrast"
                      text={intl.formatMessage(
                        { defaultMessage: "{count} text element(s)", description: "Canvas text elements count" },
                        { count: canvasElements.textCount }
                      )}
                    />
                  </Column>
                </Columns>
              )}
            </Rows>
          </Box>

          {/* Tracked Assets Section */}
          <Rows spacing="1u">
            <Columns spacing="1u" alignY="center">
              <Column>
                <Text size="small">
                  <strong>
                    {intl.formatMessage({
                      defaultMessage: "Valopankki Assets in this Design",
                      description: "Tracked assets header",
                    })}
                  </strong>
                </Text>
              </Column>
              {trackedAssets.length > 0 && (
                <Column width="content">
                  <Button variant="tertiary" size="small" onClick={handleClearAllTracking}>
                    {intl.formatMessage({ defaultMessage: "Clear all", description: "Clear all tracked assets" })}
                  </Button>
                </Column>
              )}
            </Columns>

            {trackedAssets.length === 0 ? (
              <Alert tone="info">
                {intl.formatMessage({
                  defaultMessage: "No Valopankki assets are currently tracked for this design. Add symbols, logos, or photos from the Assets tab to track usage.",
                  description: "No tracked assets notice",
                })}
              </Alert>
            ) : (
              <Rows spacing="1u">
                {trackedAssets.map((asset) => {
                  const isSelected = selectedAssetIds.includes(asset.id);
                  return (
                    <Box key={asset.id} padding="1u" background="neutralSubtle">
                      <Columns spacing="1u" alignY="center">
                        <Column width="content">
                          <Switch
                            value={isSelected}
                            onChange={() => toggleAssetSelected(asset.id)}
                          />
                        </Column>
                        {asset.thumbnailUrl ? (
                          <Column width="content">
                            <div
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: 4,
                                backgroundImage: `url(${asset.thumbnailUrl})`,
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                                backgroundColor: "#f0f0f0",
                              }}
                            />
                          </Column>
                        ) : null}
                        <Column>
                          <Text size="small"><strong>{asset.title}</strong></Text>
                          <Columns spacing="0.5u">
                            {asset.format && (
                              <Column width="content">
                                <Badge tone="contrast" text={asset.format.toUpperCase()} />
                              </Column>
                            )}
                            {asset.kind && (
                              <Column width="content">
                                <Badge tone="contrast" text={asset.kind} />
                              </Column>
                            )}
                          </Columns>
                        </Column>
                        <Column width="content">
                          <Button
                            variant="tertiary"
                            size="small"
                            onClick={() => handleRemoveTrackedAsset(asset.id)}
                          >
                            {intl.formatMessage({ defaultMessage: "Remove", description: "Remove asset button" })}
                          </Button>
                        </Column>
                      </Columns>
                    </Box>
                  );
                })}
              </Rows>
            )}
          </Rows>

          {/* Usage Report Destination & Action */}
          {trackedAssets.length > 0 && (
            <Rows spacing="1.5u">
              <FormField
                label={intl.formatMessage({ defaultMessage: "Publication / Usage Target", description: "Export target label" })}
                value={exportTarget}
                control={(props) => (
                  <Select
                    {...props}
                    onChange={(val) => setExportTarget(val)}
                    options={[
                      {
                        value: "print_pdf",
                        label: intl.formatMessage({ defaultMessage: "Print / PDF export (Esitteet, lehdet, julisteet)", description: "Print target" }),
                      },
                      {
                        value: "bulletin",
                        label: intl.formatMessage({ defaultMessage: "Parish bulletin / Kirkolliset ilmoitukset", description: "Bulletin target" }),
                      },
                      {
                        value: "flyer",
                        label: intl.formatMessage({ defaultMessage: "Flyer / Juliste / Eteisaulan taulu", description: "Flyer target" }),
                      },
                      {
                        value: "social_media",
                        label: intl.formatMessage({ defaultMessage: "Social media / Verkkojulkaisu", description: "Social target" }),
                      },
                      {
                        value: "archive",
                        label: intl.formatMessage({ defaultMessage: "Archive / Sisäinen jakelu", description: "Archive target" }),
                      },
                    ]}
                  />
                )}
              />

              <FormField
                label={intl.formatMessage({ defaultMessage: "Notes / Distribution (optional)", description: "Usage notes label" })}
                value={usageNotes}
                control={(props) => (
                  <TextInput
                    {...props}
                    onChange={setUsageNotes}
                    placeholder={intl.formatMessage({ defaultMessage: "e.g. 500 copies printed for Easter service", description: "Usage notes placeholder" })}
                  />
                )}
              />

              <Columns spacing="1u">
                <Column>
                  <Button
                    variant="secondary"
                    size="small"
                    stretch
                    loading={checkingUsage}
                    disabled={selectedAssetIds.length === 0 || reportingUsage}
                    onClick={() => void handleCheckUsage()}
                  >
                    {intl.formatMessage({ defaultMessage: "Check usage allowed", description: "Check if intended usage is allowed button" })}
                  </Button>
                </Column>
                <Column>
                  <Button
                    variant="secondary"
                    size="small"
                    stretch
                    loading={reportingUsage}
                    disabled={selectedAssetIds.length === 0 || checkingUsage}
                    onClick={() => void handleReportUsage()}
                  >
                    {intl.formatMessage(
                      {
                        defaultMessage: "Report Usage ({count})",
                        description: "Report usage button",
                      },
                      { count: selectedAssetIds.length }
                    )}
                  </Button>
                </Column>
              </Columns>

              {usageCheckResult && (
                usageCheckResult.allowed && !usageCheckResult.downstreamStop ? (
                  <Alert tone="positive">
                    {intl.formatMessage(
                      {
                        defaultMessage: "Usage allowed: all {count} checked asset(s) have active consent for {target}.",
                        description: "Usage check passed alert",
                      },
                      { count: usageCheckResult.results.length, target: usageCheckResult.intendedUsage },
                    )}
                  </Alert>
                ) : (
                  <Alert tone="critical">
                    <Rows spacing="0.5u">
                      <Text size="small">
                        <strong>
                          {usageCheckResult.downstreamStop
                            ? intl.formatMessage({
                                defaultMessage: "Downstream stop: consent withdrawn for one or more assets.",
                                description: "Downstream stop alert header",
                              })
                            : intl.formatMessage({
                                defaultMessage: "Intended usage is not allowed for one or more assets.",
                                description: "Usage blocked alert header",
                              })}
                        </strong>
                      </Text>
                      {usageCheckResult.results
                        .filter((r) => !r.allowed || r.consentWithdrawn)
                        .map((r) => (
                          <Text key={r.assetId} size="xsmall">
                            {intl.formatMessage(
                              { defaultMessage: "• {title}: {reason}", description: "Blocked asset reason line" },
                              { title: r.title || r.assetId, reason: r.reason },
                            )}
                          </Text>
                        ))}
                    </Rows>
                  </Alert>
                )
              )}

              {lastReported && (
                <Alert tone="positive">
                  {intl.formatMessage(
                    {
                      defaultMessage: "Reported {count} asset(s) to Valopankki for target {target} at {time}.",
                      description: "Last reported notice",
                    },
                    {
                      count: lastReported.count,
                      target: lastReported.target,
                      time: lastReported.time,
                    }
                  )}
                </Alert>
              )}
            </Rows>
          )}
        </Rows>
      )}
    </Rows>
  );
}
