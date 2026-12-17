import { existsSync } from "node:fs";
import path from "node:path";
import { type Browser, chromium, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type AppServer, startApp } from "@testing/helpers/app-server";
import { makeTempDir, type TempDir, writeSamplePuzzles } from "@testing/helpers/temp-dir";

const CANDIDATES = [process.env.CHROMIUM_PATH, "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome-stable"];
const executablePath = CANDIDATES.find((candidate) => candidate && existsSync(candidate));

describe.skipIf(!executablePath)("when someone tracks their puzzles in the browser", () => {
  let directory: TempDir;
  let app: AppServer;
  let browser: Browser;
  let page: Page;
  const consoleErrors: string[] = [];

  const card = (name: string) => page.getByRole("button", { name: new RegExp(`^${name}, `) });
  const viewer = () => page.getByRole("dialog");

  beforeAll(async () => {
    directory = await makeTempDir();
    await writeSamplePuzzles(directory);
    app = await startApp({ puzzlesDir: path.join(directory.path, "puzzles"), databasePath: path.join(directory.path, "progress.db") });
    browser = await chromium.launch({ executablePath, headless: true });
    page = await browser.newPage();
    page.on("console", (message) => message.type() === "error" && consoleErrors.push(message.text()));
    page.on("pageerror", (error) => consoleErrors.push(error.message));
    await page.goto(app.url);
    await card("first").waitFor();
  });

  afterAll(async () => {
    await browser?.close();
    await app?.stop();
    await directory.remove();
  });

  it("should show a card for every puzzle in the directories", async () => {
    expect(await page.getByRole("button", { name: /, (un)?solved$/ }).count()).toBe(3);
  });

  it("should draw each puzzle rather than load a picture", async () => {
    expect(await page.locator("main img").count()).toBe(0);
  });

  it("should offer nowhere to type a path or upload a file", async () => {
    expect(await page.locator("input, form").count()).toBe(0);
  });

  describe("and a puzzle is opened and marked solved", () => {
    beforeAll(async () => {
      await card("first").click();
      await viewer().getByRole("button", { name: "Mark solved" }).click();
      await viewer().getByRole("button", { name: "Mark unsolved" }).waitFor();
      await viewer().getByRole("textbox").fill("left corner first");
      await viewer().getByRole("button", { name: "Close" }).click();
      await viewer().waitFor({ state: "detached" });
    });

    it("should count it in the tally", async () => {
      expect(await page.locator(".tally").textContent()).toBe("1 of 3 solved");
    });

    it("should still be solved after the page is reloaded", async () => {
      await page.reload();
      expect(await card("first").getAttribute("aria-label")).toBe("first, solved");
    });

    it("should still have its note after the page is reloaded", async () => {
      await card("first").click();
      const note = await viewer().getByRole("textbox").inputValue();
      await page.keyboard.press("Escape");
      await viewer().waitFor({ state: "detached" });
      expect(note).toBe("left corner first");
    });

    it("should hide it when only unsolved puzzles are shown", async () => {
      await page.getByRole("button", { name: "Unsolved", exact: true }).click();
      const shown = await card("first").count();
      await page.getByRole("button", { name: "All", exact: true }).click();
      expect(shown).toBe(0);
    });

    it("should become unsolved again when its file is edited", async () => {
      await directory.write("puzzles/flat/one.txt", "# first\n..dd\nl...\nll..\n\n# second\n....\n..ll\n...l\n");
      await page.getByRole("button", { name: "Reload files" }).click();
      await page.getByRole("button", { name: "first, unsolved" }).waitFor();
      expect(await page.locator(".tally").textContent()).toBe("0 of 3 solved");
    });
  });

  describe("and a puzzle that leaves a piece off the board is opened", () => {
    it("should list that piece as still to be placed", async () => {
      await card("second").click();
      const waiting = await viewer().getByRole("region", { name: "Pieces to place" }).getByRole("listitem").count();
      await page.keyboard.press("Escape");
      await viewer().waitFor({ state: "detached" });
      expect(waiting).toBe(1);
    });
  });

  describe("and the list is filtered to puzzles with one piece left to place", () => {
    it("should show only those puzzles", async () => {
      const picker = page.getByRole("combobox", { name: "Number of pieces to place" });
      await picker.selectOption("1");
      const shown = await page.getByRole("button", { name: /, (un)?solved$/ }).evaluateAll((cards) => cards.map((card) => card.getAttribute("aria-label")));
      await picker.selectOption("");
      expect(shown).toEqual(["second, unsolved"]);
    });
  });

  describe("and the list is filtered to puzzles with up to one piece left to place", () => {
    it("should include the puzzles with none left", async () => {
      const mode = page.getByRole("combobox", { name: "Match pieces to place" });
      const count = page.getByRole("combobox", { name: "Number of pieces to place" });
      await mode.selectOption("atMost");
      await count.selectOption("1");
      const shown = await page.getByRole("button", { name: /, (un)?solved$/ }).count();
      await count.selectOption("");
      await mode.selectOption("exactly");
      expect(shown).toBe(3);
    });
  });

  describe("and the next unsolved button is used", () => {
    it("should open the first unsolved puzzle", async () => {
      await page.getByRole("button", { name: "Next unsolved" }).click();
      const heading = await viewer().getByRole("heading", { level: 2 }).textContent();
      await page.keyboard.press("Escape");
      await viewer().waitFor({ state: "detached" });
      expect(heading).toBe("first");
    });
  });

  describe("and the window is as narrow as a phone", () => {
    it("should not scroll sideways", async () => {
      await page.setViewportSize({ width: 390, height: 800 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await page.setViewportSize({ width: 1280, height: 720 });
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });

  describe("and the whole visit is over", () => {
    it("should have logged no errors in the browser console", () => {
      expect(consoleErrors).toEqual([]);
    });
  });
});
