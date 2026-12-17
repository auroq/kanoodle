import type { PuzzleRef, PuzzleUpdate, TrackedPuzzle, TrackerSnapshot } from "../model/tracker";

export interface IPuzzleApiClient {
  fetchSnapshot(): Promise<TrackerSnapshot>;
  updatePuzzle(ref: PuzzleRef, update: PuzzleUpdate): Promise<TrackedPuzzle>;
}

export class PuzzleApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "PuzzleApiError";
  }
}

type Fetch = typeof fetch;

export class HttpPuzzleApiClient implements IPuzzleApiClient {
  constructor(
    private readonly fetchImpl: Fetch = (...args) => fetch(...args),
    private readonly baseUrl = "",
  ) {}

  fetchSnapshot(): Promise<TrackerSnapshot> {
    return this.request<TrackerSnapshot>("/api/puzzles", { cache: "no-store" });
  }

  updatePuzzle(ref: PuzzleRef, update: PuzzleUpdate): Promise<TrackedPuzzle> {
    return this.request<TrackedPuzzle>(`/api/puzzles/${ref.section}/${encodeURIComponent(ref.name)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, init);
    } catch (error) {
      throw new PuzzleApiError(`could not reach the tracker: ${(error as Error).message}`, null);
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = (body as { error?: unknown } | null)?.error;
      throw new PuzzleApiError(typeof detail === "string" ? detail : `request failed with status ${response.status}`, response.status);
    }
    return body as T;
  }
}
