export const VERTEX_SHADER = `#version 300 es
precision highp float;

const vec2 QUAD[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 vUv;

void main() {
  vec2 p = QUAD[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamForward;
uniform float uFov;
uniform float uSpeed;
uniform float uBoost;
uniform float uIntensity;
uniform float uResonance;
uniform float uGalaxySeed;
uniform float uBass;
uniform float uHigh;
uniform float uPsyMode;

uniform sampler3D uNoise3D;

// Interactive Entities (max 4 nearby)
uniform vec4 uEntities[4];     // xyz = world pos, w = radius
uniform vec4 uEntityMeta[4];   // x = type (0..2), y = seed, z = glow, w = active (0..1)

// Interactive Portals (max 6)
uniform vec4 uPortals[6];      // xyz = world pos, w = ring radius
uniform vec4 uPortalMeta[6];   // xyz = ring normal, w = state

// Interactive Harmonic Orbs (max 10)
uniform vec4 uOrbs[10];        // xyz = world pos, w = radius

// Weapon Projectiles (max 6)
uniform vec4 uShots[6];        // xyz = world pos, w = active/radius

// Black Hole (pos, schwarzschildRadius) & meta (energy, supernovaFlash, active, 0)
uniform vec4 uBlackHole;
uniform vec4 uBlackHoleMeta;

// Resonance Shockwave Pulse
uniform vec3 uPulseOrigin;
uniform float uPulseRadius;
uniform float uPulseAlpha;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

const float SEA_LEVEL = 45.0;
const float CLOUD_MIN_Y = 850.0;
const float CLOUD_MAX_Y = 3350.0;

// --- Utilities ---

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(TAU * (c * t + d));
}

// 32-Sosayon Neon-Vice & Cosmic Spectrum (magenta / electric cyan / gold)
vec3 sosayonSpectrum(float t) {
  return palette(
    t + uGalaxySeed * 0.19,
    vec3(0.54, 0.48, 0.62),
    vec3(0.46, 0.45, 0.44),
    vec3(1.0, 1.0, 1.0),
    vec3(0.02, 0.36, 0.68)
  );
}

vec2 intersectSphere(vec3 ro, vec3 rd, vec3 center, float radius) {
  vec3 oc = ro - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - radius * radius;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

// --- Continuous Coastal Terrain + Neon City Towers (Bahia 32 / De Pariseo) ---

float rawTerrainHeight(vec2 xz) {
  vec2 p = xz * 0.00085 + vec2(uGalaxySeed * 17.3, uGalaxySeed * 9.1);
  float h = 0.0;
  float amp = 1.0;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);

  for (int i = 0; i < 5; i++) {
    float n = valueNoise2D(p);
    float ridge = 1.0 - abs(n * 2.0 - 1.0);
    h += mix(n, ridge * ridge, 0.55) * amp;
    p = rot * p * 2.07 + vec2(13.7, 29.1);
    amp *= 0.48;
  }
  return (h - 0.88) * 330.0 + 55.0;
}

// Adds realistic coastal skyline blocks on flat coastal terraces (48m..110m)
float terrainHeight(vec2 xz, out float isBuilding, out vec2 bCell) {
  float h = rawTerrainHeight(xz);
  isBuilding = 0.0;
  bCell = vec2(0.0);

  if (h > 48.0 && h < 118.0) {
    vec2 grid = xz * 0.036;
    vec2 id = floor(grid);
    vec2 f = fract(grid);
    float rnd = hash12(id + vec2(uGalaxySeed * 3.7, 11.1));
    // Urban coastal clusters with avenues between buildings
    if (rnd > 0.68 && f.x > 0.14 && f.x < 0.86 && f.y > 0.14 && f.y < 0.86) {
      float towerH = 22.0 + pow(fract(rnd * 17.3), 2.0) * 145.0;
      isBuilding = 1.0;
      bCell = id;
      return h + towerH;
    }
  }
  return h;
}

float terrainHeightSimple(vec2 xz) {
  float b;
  vec2 c;
  return terrainHeight(xz, b, c);
}

vec3 terrainNormal(vec2 xz, float dist) {
  float eps = clamp(dist * 0.0022, 0.45, 6.0);
  float hL = terrainHeightSimple(xz - vec2(eps, 0.0));
  float hR = terrainHeightSimple(xz + vec2(eps, 0.0));
  float hD = terrainHeightSimple(xz - vec2(0.0, eps));
  float hU = terrainHeightSimple(xz + vec2(0.0, eps));
  return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
}

vec3 waterNormal(vec2 xz, float dist) {
  float fade = exp(-dist * 0.00055);
  vec2 uv1 = xz * 0.09 + vec2(uTime * 0.55, -uTime * 0.36);
  vec2 uv2 = xz * 0.25 + vec2(-uTime * 0.72, uTime * 0.52);
  float eps = 0.24;
  float wx = (valueNoise2D(uv1 + vec2(eps, 0.0)) - valueNoise2D(uv1 - vec2(eps, 0.0))) * 0.55 +
             (valueNoise2D(uv2 + vec2(eps, 0.0)) - valueNoise2D(uv2 - vec2(eps, 0.0))) * 0.35;
  float wz = (valueNoise2D(uv1 + vec2(0.0, eps)) - valueNoise2D(uv1 - vec2(0.0, eps))) * 0.55 +
             (valueNoise2D(uv2 + vec2(0.0, eps)) - valueNoise2D(uv2 - vec2(0.0, eps))) * 0.35;
  return normalize(vec3(-wx * (0.34 + 0.14 * uBass) * fade, 1.0, -wz * (0.34 + 0.14 * uBass) * fade));
}

float terrainShadow(vec3 p, vec3 sunDir) {
  float t = 6.0;
  float res = 1.0;
  for (int i = 0; i < 8; i++) {
    vec3 sp = p + sunDir * t;
    float h = terrainHeightSimple(sp.xz);
    float diff = sp.y - h;
    if (diff < 0.0) return 0.16;
    res = min(res, 6.0 * diff / t);
    t += max(12.0, diff * 0.75);
  }
  return clamp(res, 0.16, 1.0);
}

// --- 3D Volumetric Cloud Density ---

float sampleCloudDensity(vec3 p, float heightFrac) {
  vec3 q = p * 0.00038;
  q.xz += vec2(uTime * 0.0055, -uTime * 0.003);

  vec4 n1 = texture(uNoise3D, q);
  vec4 n2 = texture(uNoise3D, q * 2.7 + vec3(0.17, -uTime * 0.006, 0.41));

  float base = n1.r * 0.58 + n1.b * 0.28 + n1.g * 0.14;
  float lowCut = smoothstep(0.0, 0.16, heightFrac);
  float highCut = 1.0 - smoothstep(0.55, 1.0, heightFrac);
  float d = base * (lowCut * highCut) - 0.25;
  if (d <= 0.0) return 0.0;

  float detail = n2.g * 0.6 + n2.a * 0.4;
  d = d - (1.0 - detail) * 0.15;
  return max(0.0, d * 2.8);
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

// --- Neon Sunset / Golden Hour to Deep Galactic Sky (NO boring dome!) ---

vec3 getSunDir(float alt) {
  float cloudClear = smoothstep(2200.0, 5200.0, alt);
  return normalize(vec3(0.42, 0.16 + 0.30 * cloudClear, -0.89));
}

vec3 renderSkyAndSpace(vec3 ro, vec3 rd, float alt) {
  float spaceMix = smoothstep(3000.0, 9600.0, alt);
  vec3 sunDir = getSunDir(alt);
  float sunCos = max(0.0, dot(rd, sunDir));

  // Neon-Vice Sunset sky: deep twilight indigo zenith -> electric violet -> golden-magenta horizon
  float horizonMask = pow(1.0 - clamp(abs(rd.y), 0.0, 1.0), 3.6);
  vec3 zenithCol = mix(vec3(0.04, 0.05, 0.16), vec3(0.015, 0.02, 0.08), smoothstep(600.0, 3800.0, alt));
  vec3 horizonCol = mix(vec3(0.24, 0.14, 0.42), vec3(1.0, 0.42, 0.56), pow(sunCos, 1.6));
  horizonCol += vec3(0.06, 0.42, 0.58) * (0.35 + 0.45 * uBass);

  vec3 atmoColor = mix(zenithCol, horizonCol, horizonMask);
  // Warm golden sunset corona + crisp solar disc
  atmoColor += vec3(1.0, 0.62, 0.36) * pow(sunCos, 12.0) * 0.62 * (1.0 - 0.7 * spaceMix);
  atmoColor += vec3(1.0, 0.94, 0.80) * smoothstep(0.9990, 0.99985, sunCos) * 4.5 * (1.0 - 0.7 * spaceMix);

  vec3 spaceVoid = vec3(0.006, 0.006, 0.018);
  vec3 sky = mix(atmoColor, spaceVoid, spaceMix);

  // Audio-reactive Concert Sky Lasers shooting from coastal skyline into space!
  float laserBand = exp(-abs(rd.y - 0.22) * 2.2) * (1.0 - 0.65 * spaceMix);
  if (laserBand > 0.01) {
    float az = atan(rd.x, -rd.z);
    float beam1 = pow(max(0.0, sin(az * 7.0 + uTime * 0.65)), 24.0);
    float beam2 = pow(max(0.0, sin(az * 11.0 - uTime * 0.92)), 28.0);
    vec3 lCol1 = vec3(0.15, 0.95, 1.0) * beam1 * (0.55 + 1.35 * uBass);
    vec3 lCol2 = vec3(1.0, 0.22, 0.82) * beam2 * (0.55 + 1.35 * uHigh);
    sky += (lCol1 + lCol2) * laserBand * (0.45 + 0.55 * uIntensity);
  }

  // Multi-Galaxy Starfield & Milky Way Band
  if (spaceMix > 0.01 || rd.y > 0.04) {
    float starVis = mix(smoothstep(0.08, 0.62, rd.y) * 0.42, 1.0, spaceMix);

    vec3 galDir = rd;
    galDir.xy = rot2(0.55 + uGalaxySeed * 0.7) * galDir.xy;
    galDir.yz = rot2(0.32 + uGalaxySeed * 0.4) * galDir.yz;
    float band = exp(-abs(galDir.y) * 5.2);

    float coreAngle = atan(galDir.z, galDir.x);
    float spiral = sin(coreAngle * 3.0 + length(galDir.xz) * 8.0 - uTime * 0.14 + uGalaxySeed * 4.0) * 0.5 + 0.5;
    vec3 galA = mix(vec3(0.28, 0.08, 0.48), vec3(0.92, 0.36, 0.52), fract(uGalaxySeed * 0.37));
    vec3 galB = mix(vec3(0.12, 0.68, 0.96), vec3(0.55, 0.85, 1.0), fract(uGalaxySeed * 0.71));
    vec3 galGlow = mix(galA, galB, spiral) * band * (0.58 + 0.35 * uBass);

    // Distant spiral galaxies
    vec3 gCell = floor(rd * 14.0 + vec3(uGalaxySeed * 3.1));
    vec3 gFrac = fract(rd * 14.0 + vec3(uGalaxySeed * 3.1)) - 0.5;
    float gRnd = hash13(gCell);
    if (gRnd > 0.964) {
      float gd = length(gFrac.xy);
      float gAng = atan(gFrac.y, gFrac.x) + gd * 16.0;
      float gArm = pow(sin(gAng * 2.0) * 0.5 + 0.5, 2.0);
      vec3 dGal = mix(vec3(1.0, 0.82, 0.55), vec3(0.45, 0.9, 1.0), gArm) * exp(-gd * 10.5) * 1.6;
      galGlow += dGal;
    }

    vec3 starAccum = vec3(0.0);
    for (int layer = 0; layer < 3; layer++) {
      float scale = 120.0 + float(layer) * 105.0;
      vec3 p = rd * scale + vec3(float(layer) * 19.3 + uGalaxySeed * 7.0) + ro * (0.00012 * float(layer + 1));
      vec3 id = floor(p);
      vec3 f = fract(p) - 0.5;
      float rnd = hash13(id);
      if (rnd > 0.962) {
        float d = length(f);
        float twinkle = 0.78 + 0.22 * sin(uTime * (2.5 + rnd * 4.0) + rnd * 40.0 + uBass * 2.0);
        float brightness = smoothstep(0.30, 0.015, d) * twinkle * (rnd - 0.960) * 32.0;
        vec3 sCol = mix(vec3(0.68, 0.90, 1.0), vec3(1.0, 0.72, 0.95), fract(rnd * 37.0));
        starAccum += sCol * brightness;
      }
    }

    sky += (galGlow + starAccum) * starVis;
  }

  return sky;
}

// --- Photorealistic Black Hole with Real Gravitational Lensing & Bass-Reactive Accretion Disk ---

vec4 renderBlackHole(vec3 ro, inout vec3 rd) {
  if (uBlackHoleMeta.z < 0.1) return vec4(0.0);

  vec3 bhPos = uBlackHole.xyz;
  float rs = uBlackHole.w;
  float energy = uBlackHoleMeta.x + uBass * 0.45;
  float flash = uBlackHoleMeta.y;

  vec3 toBH = bhPos - ro;
  float tClosest = dot(toBH, rd);
  if (tClosest < 0.0) return vec4(0.0);

  vec3 closestPt = ro + rd * tClosest;
  vec3 offset = closestPt - bhPos;
  float b = length(offset);

  float outerInfluence = rs * 8.5;
  if (b > outerInfluence) return vec4(0.0);

  vec3 bendDir = normalize(bhPos - closestPt);
  float bendStrength = (rs * rs * 1.48) / max(rs * rs * 0.55, b * b);
  rd = normalize(rd + bendDir * clamp(bendStrength, 0.0, 1.35));

  float photonR = rs * 1.42;
  float horizonMask = smoothstep(photonR * 1.04, photonR * 0.92, b);
  float photonRing = exp(-abs(b - photonR * 1.05) / (rs * 0.13)) * (1.6 + energy * 1.8);

  vec3 diskNormal = normalize(vec3(0.22, 0.94, -0.25));
  float denom = dot(rd, diskNormal);
  vec3 diskCol = vec3(0.0);

  if (abs(denom) > 0.002) {
    float tDisk = dot(bhPos - ro, diskNormal) / denom;
    if (tDisk > 0.0) {
      vec3 hitDisk = ro + rd * tDisk;
      vec3 rel = hitDisk - bhPos;
      float rDisk = length(rel);

      if (rDisk > photonR * 0.95 && rDisk < rs * 6.5) {
        vec3 tangent1 = normalize(cross(diskNormal, vec3(0.0, 0.0, 1.0)));
        vec3 tangent2 = cross(diskNormal, tangent1);
        float px = dot(rel, tangent1);
        float py = dot(rel, tangent2);

        float ang = atan(py, px) + (rs * 3.5 / max(rs, rDisk)) - uTime * (1.35 + energy * 1.8);
        vec3 nCoord = vec3(cos(ang) * rDisk * 0.002, sin(ang) * rDisk * 0.002, uTime * 0.08);
        float plasma = texture(uNoise3D, nCoord).r * 0.65 + texture(uNoise3D, nCoord * 2.4).g * 0.35;
        float radialProfile = smoothstep(photonR * 0.95, rs * 2.0, rDisk) * smoothstep(rs * 6.5, rs * 2.4, rDisk);

        vec3 velDir = normalize(-tangent1 * sin(atan(py, px)) + tangent2 * cos(atan(py, px)));
        float doppler = clamp(1.0 + dot(velDir, -rd) * 0.58, 0.42, 1.75);

        vec3 hotCol = mix(vec3(1.0, 0.28, 0.45), vec3(1.0, 0.88, 0.65), plasma * radialProfile * doppler);
        hotCol = mix(hotCol, vec3(0.42, 0.92, 1.0), clamp((doppler - 1.12) * 1.6 + uBass * 0.3, 0.0, 1.0));

        bool behindHorizon = (tDisk > tClosest) && (b < photonR);
        if (!behindHorizon) {
          diskCol = hotCol * radialProfile * (0.9 + plasma * 1.9) * doppler * (1.6 + uBass * 0.65);
        }
      }
    }
  }

  float lensedArc = exp(-abs(b - photonR * 1.28) / (rs * 0.35)) * (0.45 + 0.55 * abs(offset.y / max(1.0, b)));
  vec3 arcCol = mix(vec3(1.0, 0.45, 0.22), vec3(0.45, 0.94, 1.0), energy * 0.7) * (photonRing + lensedArc * 0.88);

  vec3 novaCol = vec3(0.0);
  if (flash > 0.01) {
    float wave = exp(-b / (rs * (2.5 + flash * 8.0)));
    novaCol = mix(vec3(0.35, 0.95, 1.0), vec3(1.0, 0.88, 0.65), wave) * flash * wave * 4.5;
  }

  return vec4(diskCol + arcCol + novaCol, horizonMask);
}

// --- Volumetric Galactic Nebula ---

vec4 raymarchNebula(vec3 ro, vec3 rd, float spaceMix, float maxDist, float dither) {
  if (spaceMix < 0.02) return vec4(0.0);

  vec3 accum = vec3(0.0);
  float trans = 1.0;

  const int STEPS = 10;
  float stepLen = 220.0;
  float t = 140.0 + dither * stepLen;

  for (int i = 0; i < STEPS; i++) {
    if (t > maxDist || trans < 0.05) break;
    vec3 p = ro + rd * t;
    vec3 q = p * 0.00022 + vec3(uGalaxySeed * 0.17, -uTime * 0.002, 0.0);
    vec4 n = texture(uNoise3D, q);
    float dens = smoothstep(0.46, 0.88, n.r * 0.65 + n.g * 0.35);

    if (dens > 0.01) {
      float colPhase = n.b * 1.3 + t * 0.0003 + uTime * 0.04;
      vec3 nebCol = mix(vec3(0.14, 0.55, 0.95), sosayonSpectrum(colPhase), 0.45 + 0.55 * uIntensity);
      float coreGlow = pow(n.a, 2.0) * (1.4 + uBass * 1.2);
      vec3 emit = nebCol * (0.35 + coreGlow) * dens * spaceMix;

      float alpha = 1.0 - exp(-dens * 0.25 * spaceMix);
      accum += trans * emit * alpha * 2.1;
      trans *= (1.0 - alpha * 0.45);
    }

    t += stepLen;
    stepLen *= 1.12;
  }

  return vec4(accum, 1.0 - trans);
}

// --- Volumetric Storm & Sunset Clouds (lit from below by Neon City + above by Sun!) ---

vec4 raymarchClouds(vec3 ro, vec3 rd, float maxDist, float alt, float dither) {
  float tEnter = 0.0;
  float tExit = maxDist;

  if (abs(rd.y) < 1e-4) {
    if (ro.y < CLOUD_MIN_Y || ro.y > CLOUD_MAX_Y) return vec4(0.0);
  } else {
    float t0 = (CLOUD_MIN_Y - ro.y) / rd.y;
    float t1 = (CLOUD_MAX_Y - ro.y) / rd.y;
    tEnter = max(0.0, min(t0, t1));
    tExit = min(maxDist, max(t0, t1));
  }

  if (tExit <= tEnter) return vec4(0.0);
  float span = min(tExit - tEnter, 5200.0);
  if (span <= 1.0) return vec4(0.0);

  vec3 sunDir = getSunDir(alt);
  float cosTheta = dot(rd, sunDir);
  float phase = mix(hgPhase(cosTheta, 0.62), hgPhase(cosTheta, -0.22), 0.30);

  const int STEPS = 30;
  float stepLen = span / float(STEPS);
  float t = tEnter + dither * stepLen;

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;

  vec3 sunCol = vec3(1.0, 0.72, 0.52) * 2.25;
  vec3 ambTop = vec3(0.32, 0.36, 0.74);
  vec3 ambBot = mix(vec3(0.45, 0.16, 0.52), vec3(0.18, 0.78, 0.95), uBass * 0.55);

  for (int i = 0; i < STEPS; i++) {
    if (transmittance < 0.025) break;

    vec3 pos = ro + rd * t;
    float hFrac = clamp((pos.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
    float dens = sampleCloudDensity(pos, hFrac);

    if (dens > 0.004) {
      vec3 sunPos = pos + sunDir * 200.0;
      float sunH = clamp((sunPos.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
      float sunDens = sampleCloudDensity(sunPos, sunH);

      float shadow = exp(-sunDens * 1.45);
      float powder = 1.0 - exp(-dens * 1.8);
      float lightEnergy = mix(shadow, shadow * powder * 1.75, 0.45);

      vec3 amb = mix(ambBot, ambTop, hFrac);
      vec3 irid = sosayonSpectrum(hFrac * 0.6 + dens * 0.35 + uTime * 0.05 + pos.x * 0.0001);
      amb = mix(amb, irid, (0.22 + 0.25 * uBass) * (0.3 + 0.7 * uIntensity));

      vec3 scatter = amb * 0.72 + sunCol * lightEnergy * (0.42 + 1.55 * phase);

      float stepAlpha = 1.0 - exp(-dens * stepLen * 0.0024);
      accumLight += transmittance * scatter * stepAlpha;
      transmittance *= (1.0 - stepAlpha);
    }

    t += stepLen;
  }

  float distFade = exp(-tEnter * 0.00010);
  return vec4(accumLight * distFade, (1.0 - transmittance) * distFade);
}

// --- Bass-Reactive 3D SDF Cosmic Titans ---

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

vec2 mapEntity(vec3 localP, float radius, float eType, float seed, float glow) {
  float pulseScale = 1.0 + uBass * 0.14;
  vec3 p = localP / (radius * pulseScale);
  float t = uTime * (0.65 + 0.35 * glow + uBass * 0.3) + seed * 10.0;

  if (eType < 0.5) {
    vec3 q = p;
    q.xz = rot2(t * 0.38) * q.xz;
    q.xy = rot2(sin(t * 0.32) * 0.5) * q.xy;

    float scale = 1.0;
    for (int i = 0; i < 3; i++) {
      q = abs(q) - vec3(0.28, 0.34, 0.28);
      q.xy = rot2(0.55 + 0.12 * sin(t)) * q.xy;
      q.yz = rot2(0.48) * q.yz;
      q *= 1.38;
      scale *= 1.38;
    }
    float lattice = sdBox(q, vec3(0.28, 0.08, 0.28)) / scale;
    float core = sdOctahedron(p, 0.36 + 0.08 * uBass);
    float d = min(core, lattice);
    return vec2(d * radius * pulseScale, (d == core) ? 0.0 : 1.0);
  } else if (eType < 1.5) {
    vec3 q = p;
    q.xz = rot2(t * 0.35) * q.xz;
    float scale = 1.0;
    float foldMod = 0.72 + 0.16 * sin(t * 0.7 + uBass);
    for (int i = 0; i < 4; i++) {
      q = abs(q) - vec3(0.32, 0.36, 0.32) * foldMod;
      q.xy = rot2(0.65 + 0.15 * sin(t * 0.4)) * q.xy;
      q.yz = rot2(0.52) * q.yz;
      q *= 1.48;
      scale *= 1.48;
    }
    float fractalDist = (sdOctahedron(q, 0.55) - 0.04) / scale;
    float heart = length(p) - (0.22 + 0.06 * uBass);
    float d = min(fractalDist, heart);
    return vec2(d * radius * pulseScale, (d == heart) ? 0.0 : 1.0);
  } else {
    vec3 q = p;
    q.xz = rot2(sin(t * 0.35) * 0.3) * q.xz;
    float body = sdBox(q, vec3(0.24, 0.55, 0.14));
    float headC = sdOctahedron(q - vec3(0.0, 0.72 + uBass * 0.08, 0.0), 0.24);
    float headL = sdOctahedron(q - vec3(-0.46, 0.52, 0.08 * sin(t)), 0.19);
    float headR = sdOctahedron(q - vec3(0.46, 0.52, -0.08 * sin(t)), 0.19);
    float heads = min(headC, min(headL, headR));
    float d = min(body, heads);
    return vec2(d * radius * pulseScale, (d == heads) ? 2.0 : 1.0);
  }
}

vec3 calcEntityNormal(vec3 localP, float radius, float eType, float seed, float glow) {
  float eps = max(0.35, radius * 0.004);
  vec2 k = vec2(1.0, -1.0);
  return normalize(
    k.xyy * mapEntity(localP + k.xyy * eps, radius, eType, seed, glow).x +
    k.yyx * mapEntity(localP + k.yyx * eps, radius, eType, seed, glow).x +
    k.yxy * mapEntity(localP + k.yxy * eps, radius, eType, seed, glow).x +
    k.xxx * mapEntity(localP + k.xxx * eps, radius, eType, seed, glow).x
  );
}

vec4 renderEntities(vec3 ro, vec3 rd, float maxT, out float outHitT) {
  outHitT = maxT;
  vec3 finalCol = vec3(0.0);
  float finalAlpha = 0.0;

  for (int i = 0; i < 4; i++) {
    vec4 meta = uEntityMeta[i];
    if (meta.w < 0.05) continue;

    vec4 ent = uEntities[i];
    vec3 center = ent.xyz;
    float radius = ent.w;

    vec2 bounds = intersectSphere(ro, rd, center, radius * 1.55);
    if (bounds.y < 0.0 || bounds.x > outHitT) continue;

    float tStart = max(0.5, bounds.x);
    float tEnd = min(outHitT, bounds.y);
    float t = tStart;
    float minDist = 1e6;
    bool hit = false;
    float matId = 0.0;

    for (int step = 0; step < 42; step++) {
      vec3 localP = ro + rd * t - center;
      vec2 res = mapEntity(localP, radius, meta.x, meta.y, meta.z);
      minDist = min(minDist, res.x);
      if (res.x < radius * 0.0035) {
        hit = true;
        matId = res.y;
        break;
      }
      t += res.x * 0.85;
      if (t > tEnd) break;
    }

    float aura = exp(-max(0.0, minDist) / (radius * 0.14));
    vec3 auraCol = sosayonSpectrum(meta.y * 2.3 + uTime * 0.14 + uBass * 0.4);

    if (hit) {
      outHitT = t;
      vec3 localP = ro + rd * t - center;
      vec3 n = calcEntityNormal(localP, radius, meta.x, meta.y, meta.z);
      float fresnel = pow(1.0 - max(0.0, dot(n, -rd)), 2.6);
      vec3 refl = reflect(rd, n);
      vec3 lightDir = normalize(vec3(0.5, 0.8, 0.3));
      float diff = max(0.15, dot(n, lightDir));
      float spec = pow(max(0.0, dot(refl, lightDir)), 32.0);

      vec3 baseCol = mix(vec3(0.12, 0.14, 0.24), sosayonSpectrum(dot(n, vec3(0.4, 0.7, 0.3)) * 0.35 + meta.y), 0.5 + 0.5 * uIntensity);
      if (matId < 0.5) {
        baseCol = mix(vec3(0.25, 0.95, 1.0), vec3(1.0, 0.85, 0.45), uBass) * (1.9 + meta.z);
      } else if (matId > 1.5) {
        baseCol = mix(vec3(0.15, 0.95, 1.0), vec3(1.0, 0.2, 0.78), sin(uTime * 3.5) * 0.5 + 0.5) * 2.0;
      } else {
        baseCol = baseCol * (0.38 + 0.85 * diff) + auraCol * (0.35 + fresnel * 1.45) + vec3(1.0) * spec;
      }

      finalCol = baseCol * meta.w;
      finalAlpha = meta.w;
    } else if (aura > 0.02) {
      finalCol += auraCol * aura * (0.4 + 0.5 * uBass) * meta.w;
      finalAlpha = max(finalAlpha, aura * 0.28 * meta.w);
    }
  }

  return vec4(finalCol, clamp(finalAlpha, 0.0, 1.0));
}

// --- Portals, Orbs & Weapon Bolts ---

vec3 renderGameplayObjects(vec3 ro, vec3 rd, float maxT) {
  vec3 glow = vec3(0.0);

  for (int i = 0; i < 6; i++) {
    vec4 p = uPortals[i];
    vec4 meta = uPortalMeta[i];
    if (abs(meta.w) < 0.01) continue;

    vec3 center = p.xyz;
    float R = p.w;
    vec3 normal = normalize(meta.xyz);
    float denom = dot(rd, normal);
    if (abs(denom) > 0.001) {
      float t = dot(center - ro, normal) / denom;
      if (t > 1.0 && t < maxT) {
        vec3 hitP = ro + rd * t;
        float distFromCenter = length(hitP - center);
        float ringDist = abs(distFromCenter - R);
        float ringCore = exp(-ringDist * 0.17);
        float outerHalo = exp(-ringDist * 0.032) * (0.35 + 0.35 * uBass);
        vec3 pCol = (meta.w > 0.0)
          ? mix(vec3(0.15, 0.95, 1.0), vec3(1.0, 0.25, 0.85), sin(uTime * 2.5 + float(i)) * 0.5 + 0.5)
          : vec3(1.0, 0.85, 0.45);
        glow += pCol * (ringCore * 2.0 + outerHalo) * exp(-t * 0.00055);
      }
    }
  }

  for (int j = 0; j < 10; j++) {
    vec4 orb = uOrbs[j];
    if (orb.w <= 0.0) continue;
    vec3 oc = orb.xyz - ro;
    float tProj = dot(oc, rd);
    if (tProj > 1.0 && tProj < maxT) {
      float dist2 = dot(oc, oc) - tProj * tProj;
      float r = orb.w * (1.0 + 0.18 * uBass);
      float d = sqrt(max(0.0, dist2));
      if (d < r * 4.0) {
        float core = smoothstep(r * 1.1, r * 0.15, d);
        float halo = exp(-d / (r * 0.85));
        vec3 oCol = mix(vec3(1.0, 0.35, 0.88), vec3(0.25, 0.95, 1.0), sin(uTime * 3.0 + float(j)) * 0.5 + 0.5);
        glow += oCol * (core * 2.2 + halo * 0.85) * exp(-tProj * 0.0007);
      }
    }
  }

  for (int k = 0; k < 6; k++) {
    vec4 shot = uShots[k];
    if (shot.w <= 0.0) continue;
    vec3 oc = shot.xyz - ro;
    float tProj = dot(oc, rd);
    if (tProj > 0.5 && tProj < maxT) {
      float dist2 = dot(oc, oc) - tProj * tProj;
      float r = shot.w;
      float d = sqrt(max(0.0, dist2));
      if (d < r * 5.0) {
        float core = smoothstep(r * 1.2, r * 0.1, d);
        float halo = exp(-d / (r * 0.9));
        glow += vec3(0.25, 0.95, 1.0) * (core * 3.6 + halo * 1.5);
      }
    }
  }

  return glow;
}

// --- Raymarch Coastal Terrain, Neon City Skyline & Ocean Water ---

bool traceTerrain(vec3 ro, vec3 rd, float maxT, out float outT, out float outIsBldg, out vec2 outCell) {
  outT = maxT;
  outIsBldg = 0.0;
  outCell = vec2(0.0);
  if (ro.y > 1900.0 || (ro.y > 480.0 && rd.y > 0.05)) return false;

  float t = 2.0;
  for (int i = 0; i < 64; i++) {
    if (t > maxT) break;
    vec3 p = ro + rd * t;
    float isB;
    vec2 cell;
    float h = terrainHeight(p.xz, isB, cell);
    float diff = p.y - h;
    if (diff < 0.4) {
      outT = t;
      outIsBldg = isB;
      outCell = cell;
      return true;
    }
    t += max(1.0, diff * 0.45 + t * 0.004);
  }
  return false;
}

vec3 shadeTerrainAndWater(vec3 ro, vec3 rd, float alt, float dither, out float surfaceDist) {
  surfaceDist = 6500.0;
  vec3 sunDir = getSunDir(alt);

  float tTerrain = 4500.0;
  float isBldg = 0.0;
  vec2 bCell = vec2(0.0);
  bool hitTerrain = traceTerrain(ro, rd, 4500.0, tTerrain, isBldg, bCell);

  float tWater = 1e9;
  bool hitWater = false;
  if (ro.y > SEA_LEVEL && rd.y < -0.001) {
    float tw = (SEA_LEVEL - ro.y) / rd.y;
    if (tw > 0.5 && tw < 4500.0) {
      tWater = tw;
      hitWater = true;
    }
  }

  if (!hitTerrain && !hitWater) {
    return vec3(-1.0);
  }

  vec3 fogColor = mix(vec3(0.28, 0.16, 0.38), vec3(0.04, 0.06, 0.16), smoothstep(1200.0, 4500.0, alt));
  fogColor += vec3(0.08, 0.25, 0.38) * uBass;

  if (hitWater && (!hitTerrain || tWater < tTerrain)) {
    surfaceDist = tWater;
    vec3 hitP = ro + rd * tWater;
    vec3 n = waterNormal(hitP.xz, tWater);
    float fresnel = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, -rd)), 5.0);

    vec3 reflDir = reflect(rd, n);
    vec3 reflSky = renderSkyAndSpace(hitP, reflDir, SEA_LEVEL);
    vec4 reflClouds = raymarchClouds(hitP, reflDir, 3800.0, SEA_LEVEL, dither);
    vec3 reflCol = reflSky * (1.0 - reflClouds.a) + reflClouds.rgb;

    // Neon skyline shimmer reflected across dark tropical bay water
    float neonShimmer = pow(max(0.0, sin(hitP.x * 0.18 + n.x * 8.0)), 6.0) * (0.4 + uBass * 0.9);
    reflCol += mix(vec3(0.15, 0.95, 1.0), vec3(1.0, 0.22, 0.82), fract(hitP.z * 0.01)) * neonShimmer * 0.35;

    float sunSpec = pow(max(0.0, dot(reflDir, sunDir)), 200.0) * 6.5;
    reflCol += vec3(1.0, 0.82, 0.65) * sunSpec;

    float depth = max(0.0, SEA_LEVEL - rawTerrainHeight(hitP.xz));
    vec3 waterBody = mix(vec3(0.04, 0.26, 0.36), vec3(0.01, 0.04, 0.12), smoothstep(0.0, 45.0, depth));
    waterBody *= max(0.25, dot(n, sunDir));

    vec3 col = mix(waterBody, reflCol, clamp(fresnel * 1.18, 0.10, 0.96));
    float fog = 1.0 - exp(-tWater * 0.00028);
    return mix(col, fogColor, fog);
  }

  surfaceDist = tTerrain;
  vec3 hitP = ro + rd * tTerrain;
  vec3 n = terrainNormal(hitP.xz, tTerrain);
  float slope = 1.0 - clamp(n.y, 0.0, 1.0);
  float h = hitP.y;

  vec3 col;
  if (isBldg > 0.5) {
    // Glass skyscraper + lit neon windows + bass-reactive rooftop beacons
    float bRnd = hash12(bCell);
    vec2 winGrid = fract(vec2(hitP.x + hitP.z, hitP.y) * 0.32);
    float winLit = step(0.28, winGrid.x) * step(0.32, winGrid.y) * step(0.52, hash12(floor(vec2(hitP.x + hitP.z, hitP.y) * 0.32) + bCell));
    vec3 neonTint = (bRnd > 0.5) ? vec3(0.2, 0.95, 1.0) : vec3(1.0, 0.28, 0.82);
    vec3 glass = vec3(0.07, 0.09, 0.14);
    float roofGlow = smoothstep(0.85, 1.0, n.y) * (0.4 + 1.2 * uBass);
    col = glass * (0.4 + max(0.0, dot(n, sunDir))) + mix(vec3(1.0, 0.88, 0.68), neonTint, 0.55) * winLit * 1.35 + neonTint * roofGlow * 0.8;
  } else {
    vec3 sandCol = vec3(0.46, 0.40, 0.34);
    vec3 grassCol = vec3(0.09, 0.18, 0.12);
    vec3 rockCol = vec3(0.20, 0.18, 0.22);
    vec3 snowCol = vec3(0.82, 0.86, 0.94);

    float micro = valueNoise2D(hitP.xz * 0.18);
    vec3 albedo = mix(grassCol, grassCol * 0.75, micro);
    albedo = mix(sandCol, albedo, smoothstep(SEA_LEVEL + 2.0, SEA_LEVEL + 14.0, h));
    albedo = mix(albedo, rockCol * (0.8 + 0.4 * micro), smoothstep(0.22, 0.46, slope));
    albedo = mix(albedo, snowCol, smoothstep(215.0, 275.0, h) * (1.0 - smoothstep(0.32, 0.55, slope)));

    float sh = terrainShadow(hitP + n * 0.6, sunDir);
    float diff = max(0.0, dot(n, sunDir));
    vec3 sunLight = vec3(1.0, 0.78, 0.64) * 2.0 * diff * sh;
    vec3 skyAmb = mix(vec3(0.14, 0.10, 0.22), vec3(0.28, 0.44, 0.72), n.y * 0.5 + 0.5) * 0.55;
    col = albedo * (sunLight + skyAmb);

    // Coastal boulevard neon strip along shoreline (46m..58m)
    float coastRoad = smoothstep(58.0, 50.0, h) * smoothstep(46.0, 49.0, h);
    float streetLamp = pow(sin(hitP.x * 0.15) * sin(hitP.z * 0.15) * 0.5 + 0.5, 6.0);
    col += mix(vec3(1.0, 0.65, 0.25), vec3(0.2, 0.95, 1.0), uBass) * coastRoad * streetLamp * 1.1;
  }

  float fog = 1.0 - exp(-tTerrain * 0.00028);
  return mix(col, fogColor, fog);
}

vec3 acesFilm(vec3 x) {
  float a = 2.51;
  float b = 0.03;
  float c = 2.43;
  float d = 0.59;
  float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 screen = vec2(ndc.x * aspect, ndc.y);

  // Optional seamless ultra-psychedelic warp & mandala resonance (off by default: uPsyMode=0)
  float psy = clamp(uPsyMode, 0.0, 1.0);
  if (psy > 0.01) {
    float rPsy = length(screen);
    float aPsy = atan(screen.y, screen.x);
    // Smooth periodic symmetry warp (zero atan -PI/+PI branch seam!)
    float wave = sin(aPsy * 6.0 + uTime * (1.1 + 0.5 * uBass)) * cos(rPsy * 5.0 - uTime * 1.9);
    float rWarped = rPsy * (1.0 + psy * (0.09 * wave + 0.06 * sin(rPsy * 11.0 - uTime * 3.8 - uBass * 2.5)));
    float twist = psy * 0.14 * sin(rPsy * 4.5 - uTime * 1.4 + uBass * 1.2);
    float ct = cos(twist);
    float st = sin(twist);
    screen = mat2(ct, -st, st, ct) * (screen * (rWarped / max(1e-4, rPsy)));
  }

  float fovScale = tan(radians(uFov) * 0.5);
  vec3 rd = normalize(
    uCamForward +
    uCamRight * (screen.x * fovScale) +
    uCamUp * (screen.y * fovScale)
  );

  float dither = hash12(gl_FragCoord.xy + fract(uTime) * 137.0);
  float alt = uCamPos.y;
  float spaceMix = smoothstep(3000.0, 9600.0, alt);

  // 1. Gravitational lensing from Black Hole
  vec3 lensedRd = rd;
  vec4 bhCol = renderBlackHole(uCamPos, lensedRd);

  // 2. Neon sunset / concert lasers / infinite galaxies sky
  vec3 col = renderSkyAndSpace(uCamPos, lensedRd, alt);
  col = col * (1.0 - bhCol.a) + bhCol.rgb;

  // 3. Bass-reactive 3D SDF Cosmic Titans
  float entityHitT = 6500.0;
  vec4 entCol = renderEntities(uCamPos, rd, entityHitT, entityHitT);

  // 4. Volumetric Galactic Nebula
  vec4 nebCol = raymarchNebula(uCamPos, lensedRd, spaceMix, entityHitT, dither);
  col = col * (1.0 - nebCol.a) + nebCol.rgb;

  col = mix(col, entCol.rgb, entCol.a);
  if (entCol.a < 0.99) {
    col += entCol.rgb * (1.0 - entCol.a) * 0.35;
  }

  // 5. Photorealistic Coastal Skyline, Mountains & Neon Bay Water
  float surfaceDist = 6500.0;
  vec3 surfaceCol = shadeTerrainAndWater(uCamPos, rd, alt, dither, surfaceDist);
  float maxObjDist = min(entityHitT, surfaceDist);
  if (surfaceCol.r >= 0.0) {
    col = surfaceCol;
  }

  // 6. Portals, Orbs & Weapon Bolts
  col += renderGameplayObjects(uCamPos, rd, maxObjDist);

  // 7. Volumetric Clouds
  vec4 clouds = raymarchClouds(uCamPos, rd, maxObjDist, alt, dither);
  col = col * (1.0 - clouds.a) + clouds.rgb;

  // 8. Resonance Shockwave Pulse
  if (uPulseAlpha > 0.01) {
    vec2 sp = intersectSphere(uCamPos, rd, uPulseOrigin, uPulseRadius);
    if (sp.y > 0.0) {
      float shellT = (sp.x > 0.0) ? sp.x : sp.y;
      if (shellT < maxObjDist) {
        vec3 hitP = uCamPos + rd * shellT;
        vec3 n = normalize(hitP - uPulseOrigin);
        float rim = pow(1.0 - abs(dot(n, rd)), 2.2);
        vec3 pCol = sosayonSpectrum(uTime * 0.35 + n.y * 0.4);
        col += pCol * (0.4 + rim * 1.45) * uPulseAlpha;
      }
    }
  }

  // 9. Hyperspace speed streaks on boost
  if (uBoost > 0.05) {
    float radial = length(screen);
    float ang = atan(screen.y, screen.x);
    float streak = pow(max(0.0, sin(ang * 42.0 + floor(uTime * 18.0) * 1.7)), 10.0);
    float edgeMask = smoothstep(0.38, 1.18, radial);
    col += mix(vec3(0.2, 0.95, 1.0), vec3(1.0, 0.25, 0.85), fract(ang)) * streak * edgeMask * uBoost * 0.55;
  }

  if (psy > 0.01) {
    float pr = length(ndc * vec2(aspect, 1.0));
    float pa = atan(ndc.y, ndc.x * aspect);
    float mandala = pow(abs(sin(pa * 6.0 + pr * 7.0 - uTime * 2.1)), 10.0) * exp(-abs(pr - 0.58 - 0.14 * sin(uTime * 1.4)) * 3.2);
    float rings = pow(max(0.0, sin(pr * 26.0 - uTime * 5.2 - uBass * 3.0)), 12.0) * smoothstep(0.05, 1.25, pr);
    vec3 prism = sosayonSpectrum(pr * 1.15 - uTime * 0.38 + sin(pa * 3.0) * 0.28);
    // Keep contrast rich instead of washing out the horizon
    col = mix(col, col * (0.55 + prism * 1.35) + prism * 0.08, psy * 0.55);
    col += prism * (mandala * 0.85 + rings * 0.42) * psy * (0.55 + uBass * 0.9);
  }

  float vig = 1.0 - 0.16 * dot(ndc, ndc);
  col *= vig;
  col = acesFilm(col);
  col = pow(col, vec3(1.0 / 2.2));

  fragColor = vec4(col, 1.0);
}
`;
