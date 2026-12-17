import { createHash } from "node:crypto";

export function canonicalText(layers: string[][]): string {
  return layers.map((layer) => layer.join("\n")).join("\n-\n");
}

export function digestOf(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function digestLayers(layers: string[][]): string {
  return digestOf(canonicalText(layers));
}
