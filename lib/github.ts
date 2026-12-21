import type { MonitorConfig } from "./types";

const API_BASE = "https://api.github.com";
const FILE_PATH = "data/monitors.json";

type GithubConfig = {
  token: string;
  repo: string;
  branch: string;
};

function getGithubConfig(): GithubConfig {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;

  if (!token || !repo) {
    throw new Error("GITHUB_TOKEN and GITHUB_REPO must be configured in Vercel environment variables.");
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    throw new Error("GITHUB_REPO must be in owner/repo format.");
  }

  return {
    token,
    repo,
    branch: process.env.GITHUB_BRANCH || "main",
  };
}

function headers(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Monitorly/1.0",
  };
}

async function getExistingFile(config: GithubConfig): Promise<{ sha: string | null }> {
  const url = `${API_BASE}/repos/${config.repo}/contents/${FILE_PATH}?ref=${encodeURIComponent(config.branch)}`;
  const response = await fetch(url, { headers: headers(config.token), cache: "no-store" });

  if (response.status === 404) return { sha: null };
  if (!response.ok) {
    throw new Error(`Could not read monitors.json from GitHub (HTTP ${response.status}). Check GITHUB_TOKEN permissions and GITHUB_REPO/GITHUB_BRANCH.`);
  }

  const data = (await response.json()) as { sha?: string };
  return { sha: typeof data.sha === "string" ? data.sha : null };
}

export async function commitMonitors(monitors: MonitorConfig[]): Promise<{ commitSha: string | null }> {
  const config = getGithubConfig();
  const existing = await getExistingFile(config);
  const content = `${JSON.stringify({ monitors }, null, 2)}\n`;

  const body = {
    message: "chore: update monitored websites from dashboard",
    content: Buffer.from(content, "utf8").toString("base64"),
    branch: config.branch,
    ...(existing.sha ? { sha: existing.sha } : {}),
  };

  const response = await fetch(`${API_BASE}/repos/${config.repo}/contents/${FILE_PATH}`, {
    method: "PUT",
    headers: { ...headers(config.token), "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`GitHub commit failed (HTTP ${response.status}). ${detail.slice(0, 300)}`.trim());
  }

  const data = (await response.json()) as { commit?: { sha?: string } };
  return { commitSha: data.commit?.sha ?? null };
}
