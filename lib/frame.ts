/** Judges a camera picture on the phone itself, so that only a good one is sent for reading and uses credit. */
export interface FrameQuality {
  /** Average brightness, 0 to 255. */
  light: number;
  /** Share of points on a hard edge. Print is full of them; blur, plain walls and faces are not. */
  print: number;
}

/** Takes RGBA pixels cut from the middle of the picture at full size: shrinking would hide blur. */
export function judgeFrame(rgba: ArrayLike<number>, width: number, height: number): FrameQuality {
  const grey = new Float32Array(width * height);
  let sum = 0;
  for (let i = 0; i < grey.length; i++) sum += grey[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
  let edges = 0;
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      // Compared with points two steps away, so single-pixel camera noise counts for less.
      if (Math.abs(4 * grey[i] - grey[i - 2] - grey[i + 2] - grey[i - 2 * width] - grey[i + 2 * width]) > 90) edges++;
    }
  }
  return { light: sum / grey.length, print: edges / grey.length };
}

/** Average change between two small pictures of the same size. High while the phone moves. */
export function movement(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i + 1] - b[i + 1]);
  return sum / (a.length / 4);
}

/** Like `movement` for two square pictures, but a view that only slid a little still counts as the same view. */
export function viewChange(a: ArrayLike<number>, b: ArrayLike<number>, size: number, reach = Math.floor(size / 6)): number {
  let best = Infinity;
  for (let dy = -reach; dy <= reach; dy += 2) {
    for (let dx = -reach; dx <= reach; dx += 2) {
      let sum = 0, count = 0;
      for (let y = Math.max(0, -dy); y < Math.min(size, size - dy); y++) {
        for (let x = Math.max(0, -dx); x < Math.min(size, size - dx); x++) {
          sum += Math.abs(a[(y * size + x) * 4 + 1] - b[((y + dy) * size + x + dx) * 4 + 1]);
          count++;
        }
      }
      best = Math.min(best, sum / count);
    }
  }
  return best;
}
