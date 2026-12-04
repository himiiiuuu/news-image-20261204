// News-image entry: "The World in One Day" — Friday 4 December 2026.
// The entry is the PNG beside this file; the program's only job is to hand
// it to the grader at /output/entry.png, byte for byte, and to report on
// stderr when the picture is past the gate's limits (so a local run shows
// the problem before the entry is sent). Runs twice and writes the same
// bytes both times; no network, no randomness, Node 22 standard library only.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, closeSync, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const SRC = new URL("./entry.png", import.meta.url);

copyFileSync(SRC, join(OUT, "entry.png"));
console.error(`main.ts: copied entry.png to ${join(OUT, "entry.png")}`);

// Report any gate limit the picture breaks, as plain lines on stderr.
for (const line of gateRefusals(SRC)) console.error(line);

// Every limit from the kit's gate.json for this bounty: at most 1 MiB,
// at most 1024 by 1024 pixels, a whole PNG or JPEG.
function gateRefusals(file: URL): string[] {
  const fd = openSync(file, "r");
  let size: number;
  let head: Buffer;
  try {
    size = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(size, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const dims = pictureDims(head);
  const found: string[] = [];
  if (size > 1048576) found.push(`picture cap: entry.png is ${size} bytes (max 1048576)`);
  if (dims === null) found.push("picture: entry.png is neither a PNG nor a JPEG");
  else if (dims.w > 1024 || dims.h > 1024)
    found.push(`picture cap: entry.png is ${dims.w}x${dims.h} pixels (max 1024x1024)`);
  if (found.length === 0) return [];
  return ["main.ts: entry.png is past the gate:", ...found.map((f) => `  ${f}`)];
}

// Width and height from a PNG IHDR or a JPEG frame header, else null.
function pictureDims(b: Uint8Array): { w: number; h: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number =>
    ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && png.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === "IHDR")
    return { w: u32(16), h: u32(20) };
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
      return { w: u16(at + 7), h: u16(at + 5) };
    else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
