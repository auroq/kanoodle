import { beforeEach, describe, expect, it, vi } from "vitest";
import { puzzleSection, trackedPuzzle } from "@testing/helpers/fixtures";
import { HttpPuzzleApiClient, PuzzleApiError } from "./puzzle-api-client";

describe("when the page talks to the tracker's API", () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
  let client: HttpPuzzleApiClient;

  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>();
    client = new HttpPuzzleApiClient(fetchMock);
  });

  describe("and it loads the puzzles", () => {
    const snapshot = { sections: [puzzleSection()] };

    beforeEach(() => {
      fetchMock.mockResolvedValue(Response.json(snapshot));
    });

    it("should ask the puzzle list endpoint", async () => {
      await client.fetchSnapshot();
      expect(fetchMock.mock.calls[0][0]).toBe("/api/puzzles");
    });

    it("should return the sections", async () => {
      expect(await client.fetchSnapshot()).toEqual(snapshot);
    });
  });

  describe("and it updates a puzzle", () => {
    beforeEach(async () => {
      fetchMock.mockResolvedValue(Response.json(trackedPuzzle({ solved: true })));
      await client.updatePuzzle({ section: "stacked", name: "my tower #1/a" }, { solved: true });
    });

    it("should address the puzzle with its name escaped", () => {
      expect(fetchMock.mock.calls[0][0]).toBe("/api/puzzles/stacked/my%20tower%20%231%2Fa");
    });

    it("should send the change as JSON", () => {
      expect(fetchMock.mock.calls[0][1]?.body).toBe('{"solved":true}');
    });

    it("should use PUT", () => {
      expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
    });
  });

  describe("and the request fails", () => {
    const cases = [
      {
        title: "use the server's explanation",
        respond: () => Promise.resolve(Response.json({ error: "no such puzzle" }, { status: 404 })),
        message: "no such puzzle",
        status: 404,
      },
      {
        title: "fall back to the status when there is no explanation",
        respond: () => Promise.resolve(new Response("<html>", { status: 502 })),
        message: "request failed with status 502",
        status: 502,
      },
      {
        title: "explain that the tracker could not be reached",
        respond: () => Promise.reject(new TypeError("fetch failed")),
        message: "could not reach the tracker: fetch failed",
        status: null,
      },
    ];

    cases.forEach(({ title, respond, message, status }) => {
      it(`should ${title}`, async () => {
        fetchMock.mockImplementation(respond);
        await expect(client.fetchSnapshot()).rejects.toEqual(new PuzzleApiError(message, status));
      });
    });
  });
});
