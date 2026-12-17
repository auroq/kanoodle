import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestError, NotFoundError } from "@/models/errors";
import { readJson, withHandler } from "./handler";

const request = () => new Request("http://tracker.test/api/puzzles");

describe("when a route handler finishes", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should pass a successful response through", async () => {
    const response = await withHandler(async () => Response.json({ ok: true }))(request(), undefined);
    expect(response.status).toBe(200);
  });

  describe("and it failed", () => {
    const cases = [
      { title: "a missing thing to 404", error: new NotFoundError("gone"), status: 404, message: "gone" },
      { title: "a bad request to 400", error: new BadRequestError("nope"), status: 400, message: "nope" },
      { title: "anything else to 500", error: new Error("secret detail"), status: 500, message: "something went wrong on the server" },
    ];

    cases.forEach(({ title, error, status, message }) => {
      const run = () =>
        withHandler(async () => {
          throw error;
        })(request(), undefined);

      it(`should map ${title}`, async () => {
        expect((await run()).status).toBe(status);
      });

      it(`should describe ${title.split(" to ")[0]} in the body`, async () => {
        expect(await (await run()).json()).toEqual({ error: message });
      });
    });

    it("should log an unexpected failure", async () => {
      await withHandler(async () => {
        throw new Error("boom");
      })(request(), undefined);
      expect(console.error).toHaveBeenCalledOnce();
    });
  });

  describe("and the body is not JSON", () => {
    it("should call it a bad request", async () => {
      const broken = new Request("http://tracker.test/", { method: "PUT", body: "{nope" });
      await expect(readJson(broken)).rejects.toBeInstanceOf(BadRequestError);
    });
  });
});
