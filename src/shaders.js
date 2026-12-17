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

vec3 dmtSpectrum(float t) {
  return palette(
    t + uGalaxySeed * 0.19,
    vec3(0.55, 0.50, 0.62),
    vec3(0.45, 0.45, 0.42),
    vec3(1.0, 1.0, 1.0),
    vec3(0.05, 0.33, 0.67)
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

// --- Photorealistic Continuous Planetary Terrain & Ocean ---

float terrainHeight(vec2 xz) {
  vec2 p = xz * 0.00085 + vec2(uGalaxySeed * 17.3, uGalaxySeed * 9.1);
  float h = 0.0;
  float amp = 1.0;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);

  // 5-octave ridged + smooth continental FBM
  for (int i = 0; i < 5; i++) {
    float n = valueNoise2D(p);
    float ridge = 1.0 - abs(n * 2.0 - 1.0);
    h += mix(n, ridge * ridge, 0.55) * amp;
    p = rot * p * 2.07 + vec2(13.7, 29.1);
    amp *= 0.48;
  }

  // Shape into coastal basins (<45m) and dramatic alpine ridges (up to ~420m)
  float base = (h - 0.88) * 340.0 + 55.0;
  return base;
}

vec3 terrainNormal(vec2 xz, float dist) {
  float eps = clamp(dist * 0.0025, 0.6, 8.0);
  float hL = terrainHeight(xz - vec2(eps, 0.0));
  float hR = terrainHeight(xz + vec2(eps, 0.0));
  float hD = terrainHeight(xz - vec2(0.0, eps));
  float hU = terrainHeight(xz + vec2(0.0, eps));
  return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
}

vec3 waterNormal(vec2 xz, float dist) {
  float fade = exp(-dist * 0.0006);
  vec2 uv1 = xz * 0.08 + vec2(uTime * 0.45, -uTime * 0.32);
  vec2 uv2 = xz * 0.23 + vec2(-uTime * 0.65, uTime * 0.48);
  float w1 = valueNoise2D(uv1) - 0.5;
  float w2 = valueNoise2D(uv2) - 0.5;
  float eps = 0.25;
  float wx = (valueNoise2D(uv1 + vec2(eps, 0.0)) - valueNoise2D(uv1 - vec2(eps, 0.0))) * 0.55 +
             (valueNoise2D(uv2 + vec2(eps, 0.0)) - valueNoise2D(uv2 - vec2(eps, 0.0))) * 0.35;
  float wz = (valueNoise2D(uv1 + vec2(0.0, eps)) - valueNoise2D(uv1 - vec2(0.0, eps))) * 0.55 +
             (valueNoise2D(uv2 + vec2(0.0, eps)) - valueNoise2D(uv2 - vec2(0.0, eps))) * 0.35;
  vec3 n = normalize(vec3(-wx * 0.32 * fade, 1.0, -wz * 0.32 * fade));
  return n;
}

float terrainShadow(vec3 p, vec3 sunDir) {
  float t = 6.0;
  float res = 1.0;
  for (int i = 0; i < 10; i++) {
    vec3 sp = p + sunDir * t;
    float h = terrainHeight(sp.xz);
    float diff = sp.y - h;
    if (diff < 0.0) return 0.12;
    res = min(res, 6.0 * diff / t);
    t += max(10.0, diff * 0.7);
  }
  return clamp(res, 0.12, 1.0);
}

// --- 3D Volumetric Cloud Density ---

float sampleCloudDensity(vec3 p, float heightFrac) {
  vec3 q = p * 0.00038;
  q.xz += vec2(uTime * 0.004, -uTime * 0.0025);

  vec4 n1 = texture(uNoise3D, q);
  vec4 n2 = texture(uNoise3D, q * 2.7 + vec3(0.17, -uTime * 0.005, 0.41));

  float base = n1.r * 0.58 + n1.b * 0.28 + n1.g * 0.14;
  float lowCut = smoothstep(0.0, 0.16, heightFrac);
  float highCut = 1.0 - smoothstep(0.55, 1.0, heightFrac);
  float profile = lowCut * highCut;

  float d = base * profile - 0.26;
  if (d <= 0.0) return 0.0;

  float detail = n2.g * 0.6 + n2.a * 0.4;
  d = d - (1.0 - detail) * 0.15;
  return max(0.0, d * 2.75);
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

// --- Photorealistic Sky, Atmosphere & Infinite Galactic Space ---

vec3 getSunDir(float alt) {
  float cloudClear = smoothstep(2200.0, 5200.0, alt);
  return normalize(vec3(0.45, 0.34 + 0.22 * cloudClear, -0.82));
}

vec3 renderSkyAndSpace(vec3 ro, vec3 rd, float alt) {
  float spaceMix = smoothstep(3200.0, 9800.0, alt);
  float sacredMix = smoothstep(3400.0, 6200.0, alt) * (1.0 - 0.45 * smoothstep(14000.0, 22000.0, alt));
  vec3 sunDir = getSunDir(alt);
  float sunCos = max(0.0, dot(rd, sunDir));

  // 1. Photorealistic Rayleigh & Mie atmospheric daylight-to-stratosphere sky
  float horizonMask = pow(1.0 - clamp(abs(rd.y), 0.0, 1.0), 4.2);
  vec3 zenithCol = mix(vec3(0.11, 0.30, 0.68), vec3(0.02, 0.05, 0.18), smoothstep(600.0, 3800.0, alt));
  vec3 horizonCol = mix(vec3(0.68, 0.78, 0.90), vec3(0.88, 0.64, 0.48), pow(sunCos, 2.0));

  vec3 atmoColor = mix(zenithCol, horizonCol, horizonMask);
  // Mie forward scattering corona + crisp solar disc
  atmoColor += vec3(1.0, 0.85, 0.65) * pow(sunCos, 16.0) * 0.45 * (1.0 - 0.7 * spaceMix);
  atmoColor += vec3(1.0, 0.96, 0.88) * smoothstep(0.9992, 0.99985, sunCos) * 4.5 * (1.0 - 0.7 * spaceMix);

  // Deep cosmic void for space
  vec3 spaceVoid = vec3(0.006, 0.007, 0.016);
  vec3 sky = mix(atmoColor, spaceVoid, spaceMix);

  // 2. Infinite Multi-Galaxy Starfield & Milky Way Dust Band
  if (spaceMix > 0.01 || rd.y > 0.05) {
    float starVis = mix(smoothstep(0.25, 0.75, rd.y) * 0.18, 1.0, spaceMix);

    vec3 galDir = rd;
    galDir.xy = rot2(0.55 + uGalaxySeed * 0.7) * galDir.xy;
    galDir.yz = rot2(0.32 + uGalaxySeed * 0.4) * galDir.yz;
    float band = exp(-abs(galDir.y) * 5.8);

    float coreAngle = atan(galDir.z, galDir.x);
    float spiral = sin(coreAngle * 3.0 + length(galDir.xz) * 8.0 - uTime * 0.08 + uGalaxySeed * 4.0) * 0.5 + 0.5;
    vec3 galA = mix(vec3(0.16, 0.08, 0.30), vec3(0.75, 0.42, 0.25), fract(uGalaxySeed * 0.37));
    vec3 galB = mix(vec3(0.12, 0.52, 0.78), vec3(0.45, 0.72, 0.96), fract(uGalaxySeed * 0.71));
    vec3 galGlow = mix(galA, galB, spiral) * band * 0.55;

    // Distant background spiral galaxies
    vec3 gCell = floor(rd * 14.0 + vec3(uGalaxySeed * 3.1));
    vec3 gFrac = fract(rd * 14.0 + vec3(uGalaxySeed * 3.1)) - 0.5;
    float gRnd = hash13(gCell);
    if (gRnd > 0.965) {
      float gd = length(gFrac.xy);
      float gAng = atan(gFrac.y, gFrac.x) + gd * 16.0;
      float gArm = pow(sin(gAng * 2.0) * 0.5 + 0.5, 2.0);
      vec3 dGal = mix(vec3(1.0, 0.85, 0.65), vec3(0.55, 0.8, 1.0), gArm) * exp(-gd * 11.0) * 1.4;
      galGlow += dGal;
    }

    // Realistic blackbody pinpoint stars
    vec3 starAccum = vec3(0.0);
    for (int layer = 0; layer < 3; layer++) {
      float scale = 125.0 + float(layer) * 105.0;
      vec3 p = rd * scale + vec3(float(layer) * 19.3 + uGalaxySeed * 7.0) + ro * (0.00012 * float(layer + 1));
      vec3 id = floor(p);
      vec3 f = fract(p) - 0.5;
      float rnd = hash13(id);
      if (rnd > 0.964) {
        float d = length(f);
        float twinkle = 0.85 + 0.15 * sin(uTime * (2.0 + rnd * 3.0) + rnd * 40.0);
        float brightness = smoothstep(0.28, 0.015, d) * twinkle * (rnd - 0.962) * 32.0;
        vec3 sCol = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.84, 0.68), fract(rnd * 37.0));
        starAccum += sCol * brightness;
      }
    }

    sky += (galGlow + starAccum) * starVis;
  }

  // 3. Subtle Sacred Geometry Atmospheric / Cosmic Lattice (modulated by Intensity)
  if (sacredMix > 0.01 && uIntensity > 0.05) {
    float theta = atan(rd.z, rd.x);
    float phi = acos(clamp(rd.y, -1.0, 1.0));
    float kFold = 12.0;
    float a = mod(theta + uTime * 0.04, TAU / kFold) - PI / kFold;
    vec2 kp = vec2(cos(a), abs(sin(a))) * (phi * 2.2);
    float r = length(kp);
    float rings = abs(sin(r * 7.5 - uTime * 0.4));
    float geom = smoothstep(0.06, 0.0, rings) * 0.42;
    vec3 geomCol = dmtSpectrum(r * 0.22 + uTime * 0.06 + uResonance * 0.35);
    sky += geomCol * geom * sacredMix * (uIntensity * 0.85);
  }

  return sky;
}

// --- Photorealistic Black Hole with Real Gravitational Lensing & Accretion Disk ---

vec4 renderBlackHole(vec3 ro, inout vec3 rd, float alt) {
  if (uBlackHoleMeta.z < 0.1) return vec4(0.0);

  vec3 bhPos = uBlackHole.xyz;
  float rs = uBlackHole.w;
  float energy = uBlackHoleMeta.x;
  float flash = uBlackHoleMeta.y;

  vec3 toBH = bhPos - ro;
  float distToBH = length(toBH);
  float tClosest = dot(toBH, rd);
  if (tClosest < 0.0) return vec4(0.0);

  vec3 closestPt = ro + rd * tClosest;
  vec3 offset = closestPt - bhPos;
  float b = length(offset); // impact parameter

  float outerInfluence = rs * 8.5;
  if (b > outerInfluence) return vec4(0.0);

  // Gravitational ray bending (Einstein ring lensing on background starfield/nebula!)
  vec3 bendDir = normalize(bhPos - closestPt);
  float bendStrength = (rs * rs * 1.45) / max(rs * rs * 0.55, b * b);
  rd = normalize(rd + bendDir * clamp(bendStrength, 0.0, 1.35));

  // Event horizon shadow + photon sphere
  float photonR = rs * 1.42;
  float horizonMask = smoothstep(photonR * 1.04, photonR * 0.92, b);
  float photonRing = exp(-abs(b - photonR * 1.05) / (rs * 0.12)) * (1.5 + energy * 1.8);

  // Relativistic Accretion Disk (tilted plane around black hole)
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
        // Swirl coordinates in disk plane
        vec3 tangent1 = normalize(cross(diskNormal, vec3(0.0, 0.0, 1.0)));
        vec3 tangent2 = cross(diskNormal, tangent1);
        float px = dot(rel, tangent1);
        float py = dot(rel, tangent2);

        float ang = atan(py, px) + (rs * 3.5 / max(rs, rDisk)) - uTime * (1.2 + energy * 1.8);
        vec3 nCoord = vec3(cos(ang) * rDisk * 0.002, sin(ang) * rDisk * 0.002, uTime * 0.08);
        float plasma = texture(uNoise3D, nCoord).r * 0.65 + texture(uNoise3D, nCoord * 2.4).g * 0.35;

        float radialProfile = smoothstep(photonR * 0.95, rs * 2.0, rDisk) * smoothstep(rs * 6.5, rs * 2.4, rDisk);

        // Relativistic Doppler beaming (one side noticeably brighter blue-white, opposite warm amber-red)
        vec3 velDir = normalize(-tangent1 * sin(atan(py, px)) + tangent2 * cos(atan(py, px)));
        float doppler = clamp(1.0 + dot(velDir, -rd) * 0.58, 0.42, 1.75);

        vec3 hotCol = mix(vec3(1.0, 0.32, 0.08), vec3(1.0, 0.88, 0.68), plasma * radialProfile * doppler);
        hotCol = mix(hotCol, vec3(0.65, 0.88, 1.0), clamp((doppler - 1.15) * 1.6, 0.0, 1.0));
        hotCol += vec3(0.45, 0.85, 1.0) * energy * 0.8;

        // Occlude back half behind event horizon shadow
        bool behindHorizon = (tDisk > tClosest) && (b < photonR);
        if (!behindHorizon) {
          diskCol = hotCol * radialProfile * (0.85 + plasma * 1.8) * doppler * 1.65;
        }
      }
    }
  }

  // Gravitational lensing halo (secondary bent disk arc around top/bottom of shadow)
  float lensedArc = exp(-abs(b - photonR * 1.28) / (rs * 0.35)) * (0.45 + 0.55 * abs(offset.y / max(1.0, b)));
  vec3 arcCol = mix(vec3(1.0, 0.55, 0.18), vec3(0.75, 0.92, 1.0), energy) * (photonRing + lensedArc * 0.85);

  // Supernova explosion burst when overloaded
  vec3 novaCol = vec3(0.0);
  if (flash > 0.01) {
    float wave = exp(-b / (rs * (2.5 + flash * 8.0)));
    novaCol = mix(vec3(0.45, 0.9, 1.0), vec3(1.0, 0.92, 0.75), wave) * flash * wave * 4.5;
  }

  vec3 total = diskCol + arcCol + novaCol;
  // horizonMask = 1 inside event horizon (occludes background completely)
  return vec4(total, horizonMask);
}

// --- Volumetric Galactic Nebula Raymarch ---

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
      float colPhase = n.b * 1.3 + t * 0.0003 + uTime * 0.03;
      vec3 nebCol = mix(
        vec3(0.14, 0.45, 0.82),
        dmtSpectrum(colPhase),
        0.35 + 0.65 * uIntensity
      );

      float coreGlow = pow(n.a, 2.0) * 1.4;
      vec3 emit = nebCol * (0.3 + coreGlow) * dens * spaceMix;

      float alpha = 1.0 - exp(-dens * 0.25 * spaceMix);
      accum += trans * emit * alpha * 2.0;
      trans *= (1.0 - alpha * 0.45);
    }

    t += stepLen;
    stepLen *= 1.12;
  }

  return vec4(accum, 1.0 - trans);
}

// --- Photorealistic Volumetric Cloud Slab ---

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

  vec3 sunCol = vec3(1.0, 0.90, 0.76) * 2.35;
  vec3 ambTop = vec3(0.58, 0.68, 0.88);
  vec3 ambBot = vec3(0.28, 0.33, 0.46);

  for (int i = 0; i < STEPS; i++) {
    if (transmittance < 0.025) break;

    vec3 pos = ro + rd * t;
    float hFrac = clamp((pos.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
    float dens = sampleCloudDensity(pos, hFrac);

    if (dens > 0.004) {
      vec3 sunPos = pos + sunDir * 200.0;
      float sunH = clamp((sunPos.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
      float sunDens = sampleCloudDensity(sunPos, sunH);

      // Beer-Lambert + multiple-scattering powder term for realistic cloud billows
      float shadow = exp(-sunDens * 1.45);
      float powder = 1.0 - exp(-dens * 1.8);
      float lightEnergy = mix(shadow, shadow * powder * 1.75, 0.45);

      vec3 amb = mix(ambBot, ambTop, hFrac);
      vec3 irid = dmtSpectrum(hFrac * 0.6 + dens * 0.35 + uTime * 0.03);
      amb = mix(amb, irid, 0.16 * uIntensity);

      vec3 scatter = amb * 0.68 + sunCol * lightEnergy * (0.42 + 1.55 * phase);

      float stepAlpha = 1.0 - exp(-dens * stepLen * 0.0024);
      accumLight += transmittance * scatter * stepAlpha;
      transmittance *= (1.0 - stepAlpha);
    }

    t += stepLen;
  }

  float distFade = exp(-tEnter * 0.00010);
  return vec4(accumLight * distFade, (1.0 - transmittance) * distFade);
}

// --- 3D SDF Hyperdimensional Cosmic Entities (No simple Saturn ring silhouette) ---

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

vec2 mapEntity(vec3 localP, float radius, float eType, float seed, float glow) {
  vec3 p = localP / radius;
  float t = uTime * (0.55 + 0.25 * glow) + seed * 10.0;

  if (eType < 0.5) {
    // ARCHETYPE 0: CRISTAL HIPERDIMENSIONAL (Articulated crystalline manifold + nested polyhedra)
    vec3 q = p;
    q.xz = rot2(t * 0.35) * q.xz;
    q.xy = rot2(sin(t * 0.28) * 0.45) * q.xy;

    float scale = 1.0;
    for (int i = 0; i < 3; i++) {
      q = abs(q) - vec3(0.28, 0.34, 0.28);
      q.xy = rot2(0.55 + 0.1 * sin(t)) * q.xy;
      q.yz = rot2(0.48) * q.yz;
      q *= 1.38;
      scale *= 1.38;
    }
    float lattice = sdBox(q, vec3(0.28, 0.08, 0.28)) / scale;
    float core = sdOctahedron(p, 0.36 + 0.05 * sin(t * 2.1));
    float d = min(core, lattice);
    float mat = (d == core) ? 0.0 : 1.0;
    return vec2(d * radius, mat);

  } else if (eType < 1.5) {
    // ARCHETYPE 1: TEJEDOR FRACTAL (Iterated kaleidoscopic folding manifold)
    vec3 q = p;
    q.xz = rot2(t * 0.32) * q.xz;

    float scale = 1.0;
    float foldMod = 0.72 + 0.14 * sin(t * 0.7);
    for (int i = 0; i < 4; i++) {
      q = abs(q) - vec3(0.32, 0.36, 0.32) * foldMod;
      q.xy = rot2(0.65 + 0.15 * sin(t * 0.4)) * q.xy;
      q.yz = rot2(0.52) * q.yz;
      q *= 1.48;
      scale *= 1.48;
    }

    float fractalDist = (sdOctahedron(q, 0.55) - 0.04) / scale;
    float heart = length(p) - 0.22;
    float d = min(fractalDist, heart);
    float mat = (d == heart) ? 0.0 : 1.0;
    return vec2(d * radius, mat);

  } else {
    // ARCHETYPE 2: TITÁN CÓSMICO DE TRES NÚCLEOS (3-Headed Procedural Cosmic Boss)
    vec3 q = p;
    q.xz = rot2(sin(t * 0.3) * 0.25) * q.xz;
    float body = sdBox(q, vec3(0.24, 0.55, 0.14));
    float headC = sdOctahedron(q - vec3(0.0, 0.72, 0.0), 0.24);
    float headL = sdOctahedron(q - vec3(-0.46, 0.52, 0.08 * sin(t)), 0.19);
    float headR = sdOctahedron(q - vec3(0.46, 0.52, -0.08 * sin(t)), 0.19);
    float heads = min(headC, min(headL, headR));
    float d = min(body, heads);
    float mat = (d == heads) ? 2.0 : 1.0;
    return vec2(d * radius, mat);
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

    vec2 bounds = intersectSphere(ro, rd, center, radius * 1.45);
    if (bounds.y < 0.0 || bounds.x > outHitT) continue;

    float tStart = max(0.5, bounds.x);
    float tEnd = min(outHitT, bounds.y);
    float t = tStart;
    float minDist = 1e6;
    bool hit = false;
    float matId = 0.0;

    for (int step = 0; step < 44; step++) {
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
    vec3 auraCol = dmtSpectrum(meta.y * 2.3 + uTime * 0.1 + meta.z * 0.5);

    if (hit) {
      outHitT = t;
      vec3 localP = ro + rd * t - center;
      vec3 n = calcEntityNormal(localP, radius, meta.x, meta.y, meta.z);
      float fresnel = pow(1.0 - max(0.0, dot(n, -rd)), 3.0);
      vec3 refl = reflect(rd, n);
      vec3 envRefl = mix(vec3(0.08, 0.14, 0.25), vec3(0.95, 0.85, 0.7), pow(max(0.0, refl.y), 2.0));

      vec3 lightDir = normalize(vec3(0.5, 0.8, 0.3));
      float diff = max(0.12, dot(n, lightDir));
      float spec = pow(max(0.0, dot(refl, lightDir)), 36.0);

      vec3 baseCol = mix(vec3(0.15, 0.18, 0.24), dmtSpectrum(dot(n, vec3(0.4, 0.7, 0.3)) * 0.3 + meta.y), 0.35 + 0.65 * uIntensity);
      if (matId < 0.5) {
        baseCol = vec3(1.0, 0.88, 0.68) * (1.8 + meta.z);
      } else if (matId > 1.5) {
        baseCol = mix(vec3(0.25, 0.95, 1.0), vec3(1.0, 0.35, 0.45), sin(uTime * 3.0) * 0.5 + 0.5) * 1.9;
      } else {
        baseCol = baseCol * (0.35 + 0.85 * diff) + envRefl * (0.25 + 0.75 * fresnel) + vec3(1.0, 0.95, 0.85) * spec;
      }

      finalCol = baseCol * meta.w;
      finalAlpha = meta.w;
    } else if (aura > 0.02) {
      finalCol += auraCol * aura * 0.38 * meta.w * (1.0 + meta.z);
      finalAlpha = max(finalAlpha, aura * 0.25 * meta.w);
    }
  }

  return vec4(finalCol, clamp(finalAlpha, 0.0, 1.0));
}

// --- Portals, Orbs & Weapon Projectiles ---

vec3 renderGameplayObjects(vec3 ro, vec3 rd, float maxT) {
  vec3 glow = vec3(0.0);

  // Portals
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
        float ringCore = exp(-ringDist * 0.18);
        float outerHalo = exp(-ringDist * 0.035) * 0.35;
        vec3 pCol = (meta.w > 0.0) ? vec3(0.32, 0.92, 1.0) : vec3(1.0, 0.85, 0.45);
        glow += pCol * (ringCore * 1.9 + outerHalo) * exp(-t * 0.00055);
      }
    }
  }

  // Orbs
  for (int j = 0; j < 10; j++) {
    vec4 orb = uOrbs[j];
    if (orb.w <= 0.0) continue;
    vec3 oc = orb.xyz - ro;
    float tProj = dot(oc, rd);
    if (tProj > 1.0 && tProj < maxT) {
      float dist2 = dot(oc, oc) - tProj * tProj;
      float r = orb.w;
      float d = sqrt(max(0.0, dist2));
      if (d < r * 4.0) {
        float core = smoothstep(r * 1.1, r * 0.15, d);
        float halo = exp(-d / (r * 0.85));
        vec3 oCol = vec3(1.0, 0.86, 0.45);
        glow += oCol * (core * 2.2 + halo * 0.75) * exp(-tProj * 0.0007);
      }
    }
  }

  // Weapon Plasma / Gravitational Shots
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
        glow += vec3(0.35, 0.95, 1.0) * (core * 3.5 + halo * 1.4);
      }
    }
  }

  return glow;
}

// --- Raymarch Photorealistic Terrain + Ocean Water ---

bool traceTerrain(vec3 ro, vec3 rd, float maxT, out float outT) {
  outT = maxT;
  if (ro.y > 1900.0 || (ro.y > 460.0 && rd.y > 0.05)) return false;

  float t = 2.0;
  for (int i = 0; i < 64; i++) {
    if (t > maxT) break;
    vec3 p = ro + rd * t;
    float h = terrainHeight(p.xz);
    float diff = p.y - h;
    if (diff < 0.35) {
      outT = t;
      return true;
    }
    t += max(1.2, diff * 0.48 + t * 0.004);
  }
  return false;
}

vec3 shadeTerrainAndWater(vec3 ro, vec3 rd, float alt, float dither, out float surfaceDist) {
  surfaceDist = 6500.0;
  vec3 sunDir = getSunDir(alt);

  float tTerrain = 4500.0;
  bool hitTerrain = traceTerrain(ro, rd, 4500.0, tTerrain);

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
    return vec3(-1.0); // missed surface
  }

  vec3 fogColor = mix(vec3(0.66, 0.76, 0.88), vec3(0.05, 0.08, 0.16), smoothstep(1500.0, 4500.0, alt));

  // Water hit before terrain
  if (hitWater && (!hitTerrain || tWater < tTerrain)) {
    surfaceDist = tWater;
    vec3 hitP = ro + rd * tWater;
    vec3 n = waterNormal(hitP.xz, tWater);
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(n, -rd)), 5.0);

    // Reflect sky + sun + clouds over ocean!
    vec3 reflDir = reflect(rd, n);
    vec3 reflSky = renderSkyAndSpace(hitP, reflDir, SEA_LEVEL);
    vec4 reflClouds = raymarchClouds(hitP, reflDir, 3800.0, SEA_LEVEL, dither);
    vec3 reflCol = reflSky * (1.0 - reflClouds.a) + reflClouds.rgb;

    float sunSpec = pow(max(0.0, dot(reflDir, sunDir)), 240.0) * 6.5;
    reflCol += vec3(1.0, 0.92, 0.76) * sunSpec;

    float depth = max(0.0, SEA_LEVEL - terrainHeight(hitP.xz));
    vec3 waterBody = mix(vec3(0.055, 0.30, 0.34), vec3(0.012, 0.045, 0.11), smoothstep(0.0, 52.0, depth));
    float sunDiff = max(0.2, dot(n, sunDir));
    waterBody *= sunDiff;

    vec3 col = mix(waterBody, reflCol, clamp(fresnel * 1.15, 0.08, 0.96));

    // Procedural shoreline foam: cheap, animated and depth-aware.
    float foamBand = 1.0 - smoothstep(0.7, 6.5, depth);
    float foamNoise = valueNoise2D(hitP.xz * 0.11 + vec2(uTime * 0.08, -uTime * 0.05));
    float waveSlope = clamp(length(n.xz) * 5.0, 0.0, 1.0);
    float foam = foamBand * smoothstep(0.48, 0.72, foamNoise) * (0.35 + 0.65 * waveSlope);
    col = mix(col, vec3(0.86, 0.91, 0.90), foam * 0.72);

    float fog = 1.0 - exp(-tWater * 0.00028);
    return mix(col, fogColor, fog);
  }

  // Terrain hit
  surfaceDist = tTerrain;
  vec3 hitP = ro + rd * tTerrain;
  vec3 n = terrainNormal(hitP.xz, tTerrain);
  float slope = 1.0 - clamp(n.y, 0.0, 1.0);
  float h = hitP.y;

  // Photorealistic terrain albedo (sand -> alpine grass/forest -> rock -> snow)
  vec3 sandCol = vec3(0.56, 0.49, 0.38);
  vec3 grassCol = vec3(0.13, 0.22, 0.11);
  vec3 rockCol = vec3(0.24, 0.22, 0.21);
  vec3 snowCol = vec3(0.86, 0.90, 0.95);

  float micro = valueNoise2D(hitP.xz * 0.18);
  vec3 albedo = mix(grassCol, grassCol * 0.75, micro);
  albedo = mix(sandCol, albedo, smoothstep(SEA_LEVEL + 2.0, SEA_LEVEL + 14.0, h));
  albedo = mix(albedo, rockCol * (0.8 + 0.4 * micro), smoothstep(0.22, 0.46, slope));
  albedo = mix(albedo, snowCol, smoothstep(215.0, 275.0, h) * (1.0 - smoothstep(0.32, 0.55, slope)));

  // Multi-scale material breakup removes the flat procedural look without texture downloads.
  float broad = valueNoise2D(hitP.xz * 0.018);
  float fine = valueNoise2D(hitP.xz * 0.72);
  float detailFade = 1.0 - smoothstep(850.0, 3000.0, tTerrain);
  albedo *= mix(0.88, 1.10, broad);
  albedo *= mix(0.94, 1.06, mix(0.5, fine, detailFade));

  float sh = terrainShadow(hitP + n * 0.6, sunDir);
  float diff = max(0.0, dot(n, sunDir));
  vec3 sunLight = vec3(1.0, 0.92, 0.80) * 2.05 * diff * sh;
  vec3 skyAmb = mix(vec3(0.12, 0.15, 0.20), vec3(0.34, 0.48, 0.72), n.y * 0.5 + 0.5) * 0.55;

  vec3 viewDir = normalize(-rd);
  vec3 halfDir = normalize(sunDir + viewDir);
  float snowMask = smoothstep(215.0, 285.0, h) * (1.0 - smoothstep(0.34, 0.58, slope));
  float wetMask = (1.0 - smoothstep(SEA_LEVEL + 5.0, SEA_LEVEL + 26.0, h)) * (1.0 - snowMask);
  float roughness = clamp(0.84 - wetMask * 0.46 - snowMask * 0.20 + slope * 0.10, 0.28, 0.94);
  float specPower = mix(18.0, 96.0, 1.0 - roughness);
  float specular = pow(max(0.0, dot(n, halfDir)), specPower) * (1.0 - roughness) * sh;

  vec3 col = albedo * (sunLight + skyAmb);
  col += vec3(1.0, 0.91, 0.78) * specular * (0.22 + wetMask * 1.25 + snowMask * 0.35);

  float fog = 1.0 - exp(-tTerrain * 0.00028);
  return mix(col, fogColor, fog);
}

// --- Tone Mapping ---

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

  float fovScale = tan(radians(uFov) * 0.5);
  vec3 rd = normalize(
    uCamForward +
    uCamRight * (screen.x * fovScale) +
    uCamUp * (screen.y * fovScale)
  );

  float dither = hash12(gl_FragCoord.xy + fract(uTime) * 137.0);
  float alt = uCamPos.y;
  float spaceMix = smoothstep(3200.0, 9800.0, alt);

  // 1. Gravitational lensing from Black Hole bends background ray direction!
  vec3 lensedRd = rd;
  vec4 bhCol = renderBlackHole(uCamPos, lensedRd, alt);

  // 2. Photorealistic sky & infinite galactic starfield (using gravitationally lensed ray)
  vec3 col = renderSkyAndSpace(uCamPos, lensedRd, alt);
  col = col * (1.0 - bhCol.a) + bhCol.rgb;

  // 3. Raymarch 3D SDF Cosmic Entities
  float entityMaxT = 6500.0;
  float entityHitT = entityMaxT;
  vec4 entCol = renderEntities(uCamPos, rd, entityMaxT, entityHitT);

  // 4. Volumetric Galactic Nebula
  vec4 nebCol = raymarchNebula(uCamPos, lensedRd, spaceMix, entityHitT, dither);
  col = col * (1.0 - nebCol.a) + nebCol.rgb;

  col = mix(col, entCol.rgb, entCol.a);
  if (entCol.a < 0.99) {
    col += entCol.rgb * (1.0 - entCol.a) * 0.35;
  }

  // 5. Photorealistic Planetary Terrain & Ocean Water
  float surfaceDist = 6500.0;
  vec3 surfaceCol = shadeTerrainAndWater(uCamPos, rd, alt, dither, surfaceDist);
  bool surfaceHit = surfaceCol.r >= 0.0;
  bool surfaceInFront = surfaceHit && surfaceDist < entityHitT;
  float maxObjDist = surfaceHit ? min(entityHitT, surfaceDist) : entityHitT;
  if (surfaceInFront) {
    col = surfaceCol;
  }

  // 6. Portals, Orbs & Weapon Bolts
  col += renderGameplayObjects(uCamPos, rd, maxObjDist);

  // 7. Volumetric Clouds (between camera and maxObjDist)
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
        vec3 pCol = dmtSpectrum(uTime * 0.3 + n.y * 0.4);
        col += pCol * (0.35 + rim * 1.35) * uPulseAlpha;
      }
    }
  }

  // 9. Hyperspace speed streaks on boost
  if (uBoost > 0.05) {
    float radial = length(screen);
    float ang = atan(screen.y, screen.x);
    float streak = pow(max(0.0, sin(ang * 42.0 + floor(uTime * 18.0) * 1.7)), 10.0);
    float edgeMask = smoothstep(0.38, 1.18, radial);
    col += vec3(0.55, 0.92, 1.0) * streak * edgeMask * uBoost * 0.48;
  }

  float vig = 1.0 - 0.18 * dot(ndc, ndc);
  col *= vig;
  col = acesFilm(col);
  col = pow(col, vec3(1.0 / 2.2));

  fragColor = vec4(col, 1.0);
}
`;
