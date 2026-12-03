export type ConnectionItem = {
  key: string;
  symbol: string;
  label: string;
  count: number;
  connected: boolean;
  detail?: string;
  names?: string[];
};

export function loadConnectionSummary(opts?: { intent?: "design" | "publish" }): Promise<ConnectionItem[]>;
