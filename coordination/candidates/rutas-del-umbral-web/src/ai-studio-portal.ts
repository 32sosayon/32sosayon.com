// Adapted from the recovered GÉNESIS‑∞ Google AI Studio export, src/game/hyperMath.ts.
export interface HypercubeTopology {
  dim: number;
  vertices: number[][];
  edges: [number, number][];
}

/**
 * Generates an exact N-dimensional hypercube with vertices in {-1, +1}^N
 * and edges connecting pairs that differ in exactly 1 coordinate (Hamming distance 1).
 */
export function generateHypercube(dim: number): HypercubeTopology {
  const safeDim = Math.max(3, Math.min(6, Math.floor(dim)));
  const count = 1 << safeDim;
  const vertices: number[][] = [];
  for (let i = 0; i < count; i++) {
    const v: number[] = new Array(safeDim);
    for (let d = 0; d < safeDim; d++) {
      v[d] = (i & (1 << d)) !== 0 ? 1 : -1;
    }
    vertices.push(v);
  }
  const edges: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    for (let d = 0; d < safeDim; d++) {
      if ((i & (1 << d)) === 0) {
        edges.push([i, i | (1 << d)]);
      }
    }
  }
  return { dim: safeDim, vertices, edges };
}

/**
 * Exact orthogonal Givens rotation in the (i, j) plane of ℝ^N.
 * Modifies `v` in place to keep zero GC overhead inside render loops.
 */
export function rotateNDInPlace(v: number[], i: number, j: number, angleRad: number): void {
  if (i >= v.length || j >= v.length || i === j) return;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const vi = v[i];
  const vj = v[j];
  v[i] = vi * c - vj * s;
  v[j] = vi * s + vj * c;
}

/**
 * Recursive stereographic/perspective projection chain ℝ^N → ℝ^(N-1) → ... → ℝ³.
 * Returns `[x, y, z, depthMetric]` where depthMetric encodes higher-D proximity (0..1).
 */
export function projectNDTo3D(
  source: readonly number[],
  cameraDistance = 3.2,
  out?: [number, number, number, number],
): [number, number, number, number] {
  const n = source.length;
  const scratch = source.slice();
  let extraDepth = 0;
  let extraCount = 0;

  for (let d = n - 1; d >= 3; d--) {
    const coord = scratch[d];
    const denom = Math.max(0.45, cameraDistance - coord);
    const k = cameraDistance / denom;
    for (let j = 0; j < d; j++) {
      scratch[j] *= k;
    }
    extraDepth += (coord + 1.5) / 3.0;
    extraCount++;
  }

  const depthNorm =
    extraCount > 0 ? Math.max(0, Math.min(1, extraDepth / extraCount)) : (scratch[2] + 1.5) / 3.0;

  if (out) {
    out[0] = scratch[0];
    out[1] = scratch[1];
    out[2] = scratch[2];
    out[3] = depthNorm;
    return out;
  }
  return [scratch[0], scratch[1], scratch[2], depthNorm];
}
