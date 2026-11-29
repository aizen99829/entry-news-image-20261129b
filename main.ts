// entry-news-image-20261129 — "The World in One Page"
// A dense one-page newspaper poster summarising world news from
// Sunday, 29 November 2026, drawn as a single 1024x1024 PNG.
//
// Pure Node.js, zero dependencies: the framebuffer is rasterised by hand
// and the PNG is encoded with the built-in zlib stream. No network, no
// clock, no randomness — the same bytes come out on every run, so the
// entry reproduces bit for bit.
//
// Run it with no arguments (smoke check): it writes /output/entry.png
// and exits 0 in well under ten seconds. An optional first argument
// overrides the output path, which is handy for local checks.
//
// All news text below is baked in as string literals, taken from the
// 29 November 2026 wire reports (Reuters, BBC, AP, NYT). Nothing is
// fetched at run time, so the poster is fully deterministic.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// ---------------------------------------------------------------------------
// Canvas and palette
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;

// Paper cream, ink black, newspaper red, deep navy, warm grey.
const PAPER: [number, number, number] = [246, 241, 229];
const INK: [number, number, number] = [20, 20, 20];
const RED: [number, number, number] = [178, 34, 34];
const NAVY: [number, number, number] = [24, 52, 92];
const GREY: [number, number, number] = [110, 108, 100];
const WHITE: [number, number, number] = [255, 255, 255];
const CARD: [number, number, number] = [255, 255, 255];
const RULE: [number, number, number] = [200, 192, 172];

// One RGB framebuffer for the whole page.
const px = new Uint8Array(W * H * 3);

function setPixel(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
      i += 3;
    }
  }
}

function hline(x: number, y: number, w: number, c: [number, number, number]): void {
  fillRect(x, y, w, 1, c);
}

// ---------------------------------------------------------------------------
// PNG encoding (deterministic: fixed zlib level, fixed filter)
// ---------------------------------------------------------------------------

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  // Truecolour, 8 bit, no interlace. Every scanline uses filter 0.
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font (all poster text is set in capitals, newspaper style)
// Each glyph is seven rows; each row is a five-bit mask, left bit first.
// ---------------------------------------------------------------------------

const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 12, 4, 8],
  ":": [0, 12, 12, 0, 12, 12, 0],
  ";": [0, 12, 12, 0, 12, 4, 8],
  "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 1, 2, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  "-": [0, 0, 0, 14, 0, 0, 0],
  "/": [1, 1, 2, 4, 8, 16, 16],
  "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8],
  "%": [24, 25, 2, 4, 8, 19, 3],
  "$": [4, 15, 20, 14, 5, 30, 4],
  "&": [12, 18, 20, 8, 21, 18, 13],
  "+": [0, 4, 4, 14, 4, 4, 0],
  "=": [0, 0, 31, 0, 31, 0, 0],
  '"': [10, 10, 10, 0, 0, 0, 0],
  "#": [10, 10, 31, 10, 31, 10, 10],
  "@": [14, 17, 23, 21, 23, 16, 14],
  "*": [0, 4, 21, 14, 21, 4, 0],
  _: [0, 0, 0, 0, 0, 0, 31],
};

// Normalise copy to what the font can draw: capitals only, straight
// quotes and plain dashes. Anything unknown becomes a space.
function norm(s: string): string {
  return s
    .toUpperCase()
    .replace(/[’‘]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/•/g, "-")
    .split("")
    .map((ch) => (FONT[ch] ? ch : " "))
    .join("");
}

function charWidth(scale: number): number {
  return 6 * scale;
}

function textWidth(s: string, scale: number): number {
  return norm(s).length * charWidth(scale) - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: [number, number, number]): void {
  const t = norm(s);
  let cx = x;
  for (const ch of t) {
    const glyph = FONT[ch];
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (bits & (1 << (4 - col))) {
          fillRect(cx + col * scale, y + row * scale, scale, scale, c);
        }
      }
    }
    cx += charWidth(scale);
  }
}

function drawTextCentered(cx: number, y: number, s: string, scale: number, c: [number, number, number]): void {
  drawText(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}

// Greedy word wrap: returns lines that fit inside maxWidth pixels.
function wrap(s: string, scale: number, maxWidth: number): string[] {
  const words = norm(s).split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxWidth || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Draw wrapped text, at most maxLines lines, and return the height used.
function drawWrapped(
  x: number,
  y: number,
  s: string,
  scale: number,
  maxWidth: number,
  maxLines: number,
  c: [number, number, number],
): number {
  const lines = wrap(s, scale, maxWidth).slice(0, maxLines);
  const lh = 9 * scale;
  lines.forEach((line, i) => drawText(x, y + i * lh, line, scale, c));
  return lines.length * lh;
}

// ---------------------------------------------------------------------------
// Line art: Bresenham lines and the lead emblem (Star of David)
// ---------------------------------------------------------------------------

function drawLine(x0: number, y0: number, x1: number, y1: number, c: [number, number, number]): void {
  let dx = Math.abs(x1 - x0);
  let dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPixel(x, y, c);
    setPixel(x + 1, y, c);
    setPixel(x, y + 1, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

// Two overlapping triangles make the six-pointed star in the lead art.
function drawStar(cx: number, cy: number, r: number, c: [number, number, number]): void {
  const up: Array<[number, number]> = [
    [cx, cy - r],
    [cx + Math.round(r * 0.87), cy + Math.round(r * 0.5)],
    [cx - Math.round(r * 0.87), cy + Math.round(r * 0.5)],
  ];
  const dn: Array<[number, number]> = [
    [cx, cy + r],
    [cx + Math.round(r * 0.87), cy - Math.round(r * 0.5)],
    [cx - Math.round(r * 0.87), cy - Math.round(r * 0.5)],
  ];
  for (let i = 0; i < 3; i++) {
    const a = up[i];
    const b = up[(i + 1) % 3];
    drawLine(a[0], a[1], b[0], b[1], c);
    const d = dn[i];
    const e = dn[(i + 1) % 3];
    drawLine(d[0], d[1], e[0], e[1], c);
  }
}

function drawCircle(cx: number, cy: number, r: number, c: [number, number, number]): void {
  // Fixed 360-step outline: deterministic, no trig surprises at scale.
  for (let deg = 0; deg < 360; deg += 1) {
    const rad = (deg * Math.PI) / 180;
    const x = cx + Math.round(r * Math.cos(rad));
    const y = cy + Math.round(r * Math.sin(rad));
    setPixel(x, y, c);
    setPixel(x + 1, y, c);
  }
}

// ---------------------------------------------------------------------------
// News card: kicker + headline + summary inside a bordered box
// ---------------------------------------------------------------------------

interface Story {
  kicker: string;
  headline: string;
  summary: string;
  source: string;
}

function drawCard(x: number, y: number, w: number, h: number, s: Story): void {
  fillRect(x, y, w, h, CARD);
  // Thin ink frame, red kicker bar on top.
  fillRect(x, y, w, 3, RED);
  fillRect(x, y + h - 1, w, 1, RULE);
  fillRect(x, y, 1, h, RULE);
  fillRect(x + w - 1, y, 1, h, RULE);
  const pad = 10;
  const inner = w - pad * 2;
  drawText(x + pad, y + 10, s.kicker, 1, RED);
  drawWrapped(x + pad, y + 24, s.headline, 2, inner, 2, INK);
  hline(x + pad, y + 62, inner, RULE);
  drawWrapped(x + pad, y + 68, s.summary, 1, inner, 2, INK);
}

// ---------------------------------------------------------------------------
// The news: Sunday, 29 November 2026 (wires: Reuters, BBC, AP, NYT)
// ---------------------------------------------------------------------------

const LEAD_KICKER = "ISRAEL — LEAD STORY";
const LEAD_HEADLINE = "NETANYAHU PITCHES UNITY GOVERNMENT TO RIVAL EISENKOT";
const LEAD_SUBHEAD = "PM COURTS FORMER ARMY CHIEF AS GRIP ON POWER SLIPS";
const LEAD_DATELINE = "JERUSALEM — SUNDAY, 29 NOVEMBER 2026 — REUTERS";

const STORIES: Story[] = [
  {
    kicker: "GAZA — MSF",
    headline: "DRONE STRIKE KILLS TWO MSF STAFF IN GAZA",
    summary: "MSF condemns the Israeli strike outside its Gaza clinic that killed two staff.",
    source: "REUTERS",
  },
  {
    kicker: "GAZA",
    headline: "HAMAS LEADER'S SON SURVIVES ISRAELI AIRSTRIKE",
    summary: "The son of the Hamas leader escapes an Israeli air strike on Gaza, officials say.",
    source: "REUTERS",
  },
  {
    kicker: "AFGHANISTAN",
    headline: "BLAST AT AFGHAN SCHOOL KILLS AT LEAST 10",
    summary: "More than 100 wounded in an explosion at a school in eastern Afghanistan.",
    source: "BBC",
  },
  {
    kicker: "BLACK FRIDAY",
    headline: "US ONLINE SPENDING HITS RECORD $13.1 BILLION",
    summary: "Black Friday online sales rise 11 percent to a record 13.1 billion dollars in the US.",
    source: "REUTERS",
  },
  {
    kicker: "CRYPTO",
    headline: "TRUMP-BACKED TOKEN CRASHES ABOUT 50% OVERNIGHT",
    summary: "World Liberty crypto token plunges about 50 percent in overnight trading.",
    source: "AP",
  },
  {
    kicker: "TAIWAN",
    headline: "TAIWAN VOTES AS CHINA SENDS FIGHTER JETS",
    summary: "Taiwan holds local elections while China flies fighter jets near the island.",
    source: "REUTERS",
  },
  {
    kicker: "AUSTRALIA",
    headline: "CONSERVATIVES BEAT LABOR IN VICTORIA POLL",
    summary: "Australian conservatives defeat Labor in the Victoria state election.",
    source: "BBC",
  },
  {
    kicker: "FALKLANDS",
    headline: "COURT REJECTS BID TO BLOCK FALKLANDS DRILLING",
    summary: "Judges vote 18-3 against Argentina's bid to stop oil drilling near the Falklands.",
    source: "REUTERS",
  },
  {
    kicker: "ALBANIA",
    headline: "STUDENT PROTESTS IN ALBANIA TURN VIOLENT",
    summary: "Student protests in Albania turn violent as crowds clash with police.",
    source: "AP",
  },
  {
    kicker: "USA — WEATHER",
    headline: "STORM FLOODS EAST COAST, 160,000 LOSE POWER",
    summary: "Thanksgiving storm floods the East Coast; 160,000 homes lose power, Macy's parade delayed.",
    source: "NYT",
  },
  {
    kicker: "CHESS",
    headline: "GUKESH AND SINDAROV DRAW GAME 4, LEVEL AT 2-2",
    summary: "World Chess Championship Game 4 ends in a draw; Gukesh and Sindarov level at 2-2.",
    source: "REUTERS",
  },
  {
    kicker: "UNITED NATIONS",
    headline: "UN RAPPORTEUR ALBANESE FREED IN COSTA RICA",
    summary: "UN special rapporteur Francesca Albanese freed after detention at Costa Rica airport.",
    source: "AP",
  },
  {
    kicker: "RIYADH",
    headline: "HOUTHI ATTACK ON RIYADH TOWER WOUNDS 11",
    summary: "Houthi attack on a Riyadh tower leaves 11 people wounded, officials say.",
    source: "REUTERS",
  },
  {
    kicker: "INDIA",
    headline: "POLICE USE WATER CANNON AT META PROTEST",
    summary: "Indian police disperse a protest outside Meta's office with a water cannon.",
    source: "BBC",
  },
  {
    kicker: "UKRAINE",
    headline: "ZELENSKYY PRESSES US ON RUSSIA, QUESTIONS TRUMP",
    summary: "Zelenskyy urges the US to press Russia and questions Trump calling Putin a friend.",
    source: "REUTERS",
  },
  {
    kicker: "SPAIN",
    headline: "SANCHEZ CAMPAIGN ENDS AS SPAIN HEADS TO POLLS",
    summary: "Sanchez election campaign ends in Spain; voters head to the polls on Sunday.",
    source: "AP",
  },
  {
    kicker: "OIL",
    headline: "BRENT NEARS $95 AS OPEC+ SET TO HOLD TARGETS",
    summary: "Brent nears 95 dollars; OPEC+ expected to hold first-quarter output targets.",
    source: "REUTERS",
  },
  {
    kicker: "BY THE NUMBERS",
    headline: "THE DAY IN NUMBERS",
    summary: "Black Friday $13.1B, Brent near $95, 160,000 homes dark, chess level 2-2.",
    source: "REUTERS",
  },
];

// ---------------------------------------------------------------------------
// Page composition
// ---------------------------------------------------------------------------

function drawMasthead(): void {
  // Top furniture strip.
  drawText(28, 8, "THE SUNDAY EDITION — NO. 333", 1, GREY);
  const price = "PRICE: FREE";
  drawText(W - 28 - textWidth(price, 1), 8, price, 1, GREY);
  fillRect(28, 24, W - 56, 2, RED);
  // Black masthead band with the paper name and the date.
  fillRect(28, 30, W - 56, 96, INK);
  drawTextCentered(W / 2, 44, "THE WORLD IN ONE PAGE", 6, PAPER);
  drawTextCentered(W / 2, 96, "SUNDAY, 29 NOVEMBER 2026", 2, PAPER);
  fillRect(28, 126, W - 56, 2, RED);
}

function drawLead(): void {
  const x = 28;
  const y = 138;
  const w = W - 56;
  const h = 200;
  fillRect(x, y, w, h, CARD);
  fillRect(x, y, w, 2, INK);
  fillRect(x, y + h - 2, w, 2, INK);
  fillRect(x, y, 2, h, INK);
  fillRect(x + w - 2, y, 2, h, INK);
  drawText(x + 20, y + 16, LEAD_KICKER, 2, RED);
  drawWrapped(x + 20, y + 40, LEAD_HEADLINE, 4, 630, 3, INK);
  drawText(x + 20, y + 152, LEAD_SUBHEAD, 2, NAVY);
  drawText(x + 20, y + 178, LEAD_DATELINE, 1, GREY);
  // Art-led emblem on the right: circled six-pointed star.
  drawCircle(848, 238, 84, NAVY);
  drawCircle(848, 238, 78, RED);
  drawStar(848, 238, 54, NAVY);
  drawStar(848, 238, 46, RED);
}

function drawGrid(): void {
  drawText(28, 350, "THE WORLD TODAY", 2, INK);
  const right = "17 STORIES — 1 PAGE";
  drawText(W - 28 - textWidth(right, 1), 354, right, 1, GREY);
  fillRect(28, 372, W - 56, 2, RED);
  const cw = 312;
  const ch = 86;
  const gapX = 16;
  const gapY = 10;
  const y0 = 382;
  STORIES.forEach((s, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    drawCard(28 + col * (cw + gapX), y0 + row * (ch + gapY), cw, ch, s);
  });
}

function drawFooter(): void {
  fillRect(28, 960, W - 56, 64, INK);
  drawTextCentered(W / 2, 976, "SOURCES: REUTERS — BBC — AP — NYT", 1, PAPER);
  drawTextCentered(W / 2, 992, "ALL STORIES FROM SUNDAY, 29 NOVEMBER 2026 — THE WORLD IN ONE PAGE", 1, PAPER);
}

// ---------------------------------------------------------------------------
// Entry point: draw the page, write the PNG, exit 0 fast.
// ---------------------------------------------------------------------------

function main(): void {
  const out = process.argv[2] || "/output/entry.png";
  fillRect(0, 0, W, H, PAPER);
  drawMasthead();
  drawLead();
  drawGrid();
  drawFooter();
  const png = encodePng();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, png);
  console.log(`wrote ${out} (${png.length} bytes, ${W}x${H})`);
}

main();
