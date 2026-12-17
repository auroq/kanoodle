import { describe, expect, it } from "vitest";
import { canonicalText, digestLayers } from "./digest";

describe("when hashing the cells of a puzzle", () => {
  it("should join rows with newlines and layers with a dash line", () => {
    expect(canonicalText([["a"], ["ab", ".b"]])).toBe("a\n-\nab\n.b");
  });

  it("should give identical cells the same hash", () => {
    expect(digestLayers([["ab", "cd"]])).toBe(digestLayers([["ab", "cd"]]));
  });

  it("should give different cells a different hash", () => {
    expect(digestLayers([["ab", "cd"]])).not.toBe(digestLayers([["ab", "dc"]]));
  });

  it("should tell one layer of two rows from two layers of one row", () => {
    expect(digestLayers([["ab", "cd"]])).not.toBe(digestLayers([["ab"], ["cd"]]));
  });

  it("should produce a sha-256 hex string", () => {
    expect(digestLayers([["a"]])).toMatch(/^[0-9a-f]{64}$/);
  });
});
