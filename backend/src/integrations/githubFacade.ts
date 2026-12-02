export type RepositoryCheck = "existe" | "no_existe" | "sin_respuesta";

export interface CommitSummary {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

interface GitHubTarget {
  owner: string;
  repo: string;
  branch?: string;
  pullNumber?: string;
}

interface GitHubCommitItem {
  sha: string;
  html_url: string;
  commit: { message: string; author?: { name?: string; date?: string } };
}

// Patrón GoF Facade (estructural): oculta la API REST de GitHub detrás de dos métodos simples
export class GitHubFacade {
  constructor(
    private readonly enabled: boolean,
    private readonly token?: string,
    private readonly timeoutMs = 4000
  ) {}

  parse(url: string): GitHubTarget | null {
    try {
      const parts = new URL(url).pathname.split("/").filter(Boolean);
      if (parts.length < 2) return null;
      const target: GitHubTarget = { owner: parts[0], repo: parts[1].replace(/\.git$/, "") };
      if (parts[2] === "tree" && parts[3]) target.branch = parts.slice(3).join("/");
      if (parts[2] === "pull" && parts[3]) target.pullNumber = parts[3];
      return target;
    } catch {
      return null;
    }
  }

  async validarRepositorio(url: string): Promise<RepositoryCheck> {
    if (!this.enabled) return "existe";
    const target = this.parse(url);
    if (!target) return "no_existe";
    try {
      const response = await this.get(`/repos/${target.owner}/${target.repo}`);
      if (response.status === 404) return "no_existe";
      return response.ok ? "existe" : "sin_respuesta";
    } catch {
      return "sin_respuesta";
    }
  }

  async obtenerCommits(url: string, limit = 5): Promise<CommitSummary[]> {
    if (!this.enabled) return [];
    const target = this.parse(url);
    if (!target) return [];

    let path = `/repos/${target.owner}/${target.repo}/commits?per_page=${limit}`;
    if (target.pullNumber) {
      path = `/repos/${target.owner}/${target.repo}/pulls/${target.pullNumber}/commits?per_page=${limit}`;
    } else if (target.branch) {
      path += `&sha=${encodeURIComponent(target.branch)}`;
    }

    try {
      const response = await this.get(path);
      if (!response.ok) return [];
      const items = (await response.json()) as GitHubCommitItem[];
      return items.slice(0, limit).map((item) => ({
        sha: item.sha.slice(0, 7),
        message: item.commit.message.split("\n")[0],
        author: item.commit.author?.name ?? "Desconocido",
        date: item.commit.author?.date ?? "",
        url: item.html_url
      }));
    } catch {
      return [];
    }
  }

  private get(path: string) {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "workly-del-aula-al-mercado"
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    return fetch(`https://api.github.com${path}`, {
      headers,
      signal: AbortSignal.timeout(this.timeoutMs)
    });
  }
}
