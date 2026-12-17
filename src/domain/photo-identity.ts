import { digestOf } from "./digest";

export function photoName(number: number): string {
  return String(number).padStart(3, "0");
}

export function photoDigest(number: number): string {
  return digestOf(`photo:${number}`);
}
