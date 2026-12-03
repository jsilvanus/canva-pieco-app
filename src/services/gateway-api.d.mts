// Types for gateway-api.mjs, used by the TypeScript UI in src/app.
export type Task = {
  taskId: string;
  presentationId?: string;
  /** The piprogram library item of the pushed slides (what a playlist holds). */
  itemId?: string | null;
  state: string;
  progress?: number;
  pageCount?: number;
  downloaded?: { done: number; total: number };
  pictures?: { done: number; total: number };
  ready?: boolean;
  error?: string | null;
};
type PageRef = { url: string; pageNumber: number; name?: string };

export class GatewayError extends Error {}
export function setFetchImpl(fn: typeof fetch): void;
export function resetFetchImpl(): void;
export function parseUseAt(text: string): string | string[] | null;
export function pushContent(args: {
  title: string;
  pages: PageRef[];
  useAt?: string | string[] | null;
  target?: string | null;
  orientation?: "landscape" | "portrait" | null;
  designId?: string | null;
  itemId?: string | null;
  tags?: string[] | null;
  creator?: string | null;
  gatewayUrl?: string | null;
}): Promise<Task>;

export type OverwriteTarget = {
  itemId?: string;
  title: string;
  designId?: string;
  gatewayUrl?: string;
  useAt?: string | string[] | null;
  targetKind?: "piprogram" | "signage" | "signage-view" | "valopankki";
  screenId?: string;
  targetDate?: string;
  collectionId?: string;
};

export function getOverwriteTarget(): OverwriteTarget | null;
export function setOverwriteTarget(target: OverwriteTarget | null): void;
export function clearOverwriteTarget(): void;

export type PiProgramItem = {
  id: string;
  title: string;
  kind: string;
  enabled?: boolean;
  creator?: string | null;
  useAt?: string[];
  createdAt?: string;
  tags?: string[];
  steps?: Array<{ step: number; title?: string; imageUrl?: string; thumbnailUrl?: string }>;
  canva?: {
    designId?: string;
    mode?: string;
    pageCount?: number;
    pages?: Array<{ pageNumber: number; title?: string; assetUrl?: string; assetId?: string }>;
  };
  media?: {
    kind?: "image" | "video" | "audio";
    mimeType?: string;
  };
};

export function listPiProgramItems(opts?: {
  gatewayUrl?: string | null;
  signal?: AbortSignal;
}): Promise<PiProgramItem[]>;

export function getPiProgramOriginalAssetUrl(
  item: PiProgramItem,
  pageNumber?: number,
  opts?: { gatewayUrl?: string },
): string;
export function getTask(taskId: string): Promise<Task>;
export function waitForTask(
  taskId: string,
  options?: { onUpdate?: (task: Task) => void; pollMs?: number; timeoutMs?: number; sleep?: (ms: number) => Promise<unknown> },
): Promise<Task>;
export function setupPresentation(args: {
  presentationId: string;
  pipelineId: string;
  matrixRoute: string;
  unblankProjectors: boolean;
  cueSlide?: number | null;
  piOutput?: string | null;
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<{ picMute?: boolean }>;
export function controlSlide(args: {
  pipelineId: string;
  action: string;
  page?: number;
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<{ currentPage?: number } | null>;
export function toggleFtb(args: {
  pipelineId: string;
  enabled: boolean;
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<unknown>;
export function setProjectorPicMute(args: {
  muted: boolean;
  pipelineId: string;
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<unknown>;
export function pushCanvaGraphic(args: {
  title: string;
  image?: string;
  imageUrl?: string;
  movement?: string;
  autoHideMs?: number;
  keyer?: string;
  slot?: number;
  useAt?: string | string[] | null;
  tags?: string[] | null;
  creator?: string | null;
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<unknown>;
export function setCanvaGraphicOffAir(args?: {
  keyer?: string;
  index?: number;
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<unknown>;
export function getGatewayStatus(
  pipelineId?: string,
  opts?: { gatewayUrl?: string | null; baseUrl?: string | null },
): Promise<{ isSimulated?: boolean }>;
export function describeTask(task: Task): { percent: number; label: string };
export type GoLiveStep = { action: string; params: Record<string, unknown> };
export type GoLiveOptions = { itemId: string; title?: string; feed: string; piOutput: string; projector: string; ftb: boolean };
export type GoLiveList = { id: string; name: string; expiresAt: string | null; runPath: string; link: string | null; isSimulated?: boolean };
export function buildGoLiveSteps(options: GoLiveOptions): GoLiveStep[];
export function createGoLiveList(options: GoLiveOptions): Promise<GoLiveList>;

export function listCanvaAnimations(opts?: {
  gatewayUrl?: string | null;
  baseUrl?: string | null;
}): Promise<Array<string | { id: string; label?: string }>>;
