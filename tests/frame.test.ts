import { describe, expect, it } from "vitest";
import { judgeFrame, movement, viewChange } from "@/lib/frame";

const SIZE = 60;
const picture = (value: (x: number, y: number) => number) => {
  const out = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) out.fill(value(i % SIZE, Math.floor(i / SIZE)), i * 4, i * 4 + 4);
  return out;
};
describe("camera picture check", () => {
  const print = picture((x, y) => (y % 10 < 6 && x % 6 < 2 ? 20 : 235));
  const blurred = picture((x) => 128 + 60 * Math.sin(x / 8));
  it("tells sharp print from blur and plain walls", () => {
    expect(judgeFrame(print, SIZE, SIZE).print).toBeGreaterThan(0.1);
    expect(judgeFrame(blurred, SIZE, SIZE).print).toBeLessThan(0.005);
    expect(judgeFrame(picture((x, y) => 120 + ((x * 7 + y * 13) % 9)), SIZE, SIZE).print).toBeLessThan(0.005);
  });
  it("treats a view that slid a little as the same view", () => {
    const page = (sx: number, sy: number, seed = 1) => picture((x, y) => (Math.sin(Math.floor((x + sx) / 5) * 12.9 * seed + Math.floor((y + sy) / 5) * 78.2) > 0 ? 30 : 220));
    expect(viewChange(page(0, 0), page(4, 6), SIZE)).toBeLessThan(2);
    expect(viewChange(page(0, 0), page(0, 0, 3.7), SIZE)).toBeGreaterThan(40);
  });
  it("measures light and movement", () => {
    expect(judgeFrame(picture(() => 30), SIZE, SIZE).light).toBeCloseTo(30, 0);
    expect(movement(print, print)).toBe(0);
    expect(movement(print, blurred)).toBeGreaterThan(20);
  });
});
