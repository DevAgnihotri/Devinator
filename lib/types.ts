export type MonitorConfig = {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
};

export type MonitorResult = {
  id: string;
  name: string;
  url: string;
  status: "UP" | "DOWN";
  httpStatus: number | null;
  responseTimeMs: number | null;
  checkedAt: string;
  error: string | null;
};

export type CheckSummary = {
  checkedAt: string;
  total: number;
  up: number;
  down: number;
  skipped: number;
  results: MonitorResult[];
};

export type StatusResponse = CheckSummary & {
  hasData: boolean;
};
