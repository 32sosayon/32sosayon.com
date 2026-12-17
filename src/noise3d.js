/**
 * Generates a tileable 64x64x64 RGBA8 3D noise texture for fast WebGL2 raymarching.
 * R: low-frequency Perlin-like value noise
 * G: medium-frequency FBM cloud detail
 * B: Worley-like cellular billow
 * A: high-frequency wispy turbulence
 */
export function createNoise3DTexture(gl, size = 64) {
  const data = new Uint8Array(size * size * size * 4);

  function hash3(ix, iy, iz, period) {
    const wx = ((ix % period) + period) % period;
    const wy = ((iy % period) + period) % period;
    const wz = ((iz % period) + period) % period;
    let n = wx * 374761393 + wy * 668265263 + wz * 2147483647;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  function smoothNoise(x, y, z, period) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;

    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);

    const n000 = hash3(ix, iy, iz, period);
    const n100 = hash3(ix + 1, iy, iz, period);
    const n010 = hash3(ix, iy + 1, iz, period);
    const n110 = hash3(ix + 1, iy + 1, iz, period);
    const n001 = hash3(ix, iy, iz + 1, period);
    const n101 = hash3(ix + 1, iy, iz + 1, period);
    const n011 = hash3(ix, iy + 1, iz + 1, period);
    const n111 = hash3(ix + 1, iy + 1, iz + 1, period);

    const nx00 = n000 + (n100 - n000) * ux;
    const nx10 = n010 + (n110 - n010) * ux;
    const nx01 = n001 + (n101 - n001) * ux;
    const nx11 = n011 + (n111 - n011) * ux;

    const nxy0 = nx00 + (nx10 - nx00) * uy;
    const nxy1 = nx01 + (nx11 - nx01) * uy;

    return nxy0 + (nxy1 - nxy0) * uz;
  }

  function worley(x, y, z, cells) {
    const px = x * cells;
    const py = y * cells;
    const pz = z * cells;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const iz = Math.floor(pz);
    let minDist = 99.0;

    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = ix + dx;
          const cy = iy + dy;
          const cz = iz + dz;
          const jx = hash3(cx, cy, cz, cells);
          const jy = hash3(cx + 17, cy + 31, cz + 47, cells);
          const jz = hash3(cx + 59, cy + 73, cz + 97, cells);
          const fx = cx + jx - px;
          const fy = cy + jy - py;
          const fz = cz + jz - pz;
          const d = fx * fx + fy * fy + fz * fz;
          if (d < minDist) minDist = d;
        }
      }
    }
    return 1.0 - Math.min(1.0, Math.sqrt(minDist));
  }

  let ptr = 0;
  for (let z = 0; z < size; z++) {
    const nz = z / size;
    for (let y = 0; y < size; y++) {
      const ny = y / size;
      for (let x = 0; x < size; x++) {
        const nx = x / size;

        const r =
          smoothNoise(nx * 4, ny * 4, nz * 4, 4) * 0.65 +
          smoothNoise(nx * 8, ny * 8, nz * 8, 8) * 0.35;

        const g =
          smoothNoise(nx * 8, ny * 8, nz * 8, 8) * 0.55 +
          smoothNoise(nx * 16, ny * 16, nz * 16, 16) * 0.3 +
          smoothNoise(nx * 32, ny * 32, nz * 32, 32) * 0.15;

        const b = worley(nx, ny, nz, 6) * 0.7 + worley(nx, ny, nz, 12) * 0.3;

        const a =
          smoothNoise(nx * 16, ny * 16, nz * 16, 16) * 0.6 +
          smoothNoise(nx * 32, ny * 32, nz * 32, 32) * 0.4;

        data[ptr++] = Math.min(255, Math.max(0, Math.floor(r * 255)));
        data[ptr++] = Math.min(255, Math.max(0, Math.floor(g * 255)));
        data[ptr++] = Math.min(255, Math.max(0, Math.floor(b * 255)));
        data[ptr++] = Math.min(255, Math.max(0, Math.floor(a * 255)));
      }
    }
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.RGBA8,
    size,
    size,
    size,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    data
  );
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
  gl.bindTexture(gl.TEXTURE_3D, null);
  return tex;
}
