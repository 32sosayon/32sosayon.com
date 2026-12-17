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

uniform sampler3D uNoise3D;

// Interactive Entities (max 4 nearby)
uniform vec4 uEntities[4];     // xyz = world pos, w = radius
uniform vec4 uEntityMeta[4];   // x = type (0..2), y = seed, z = glow, w = active (0..1)

// Interactive Portals (max 6)
uniform vec4 uPortals[6];      // xyz = world pos, w = ring radius
uniform vec4 uPortalMeta[6];   // xyz = ring normal, w = state (0=inactive, >0 active, <0 passed)

// Interactive Harmonic Orbs (max 10)
uniform vec4 uOrbs[10];        // xyz = world pos, w = radius (<=0 inactive)

// Resonance Shockwave Pulse
uniform vec3 uPulseOrigin;
uniform float uPulseRadius;
uniform float uPulseAlpha;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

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

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// Iridescent DMT spectral palette (Inigo Quilez cosine palette)
vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(TAU * (c * t + d));
}

vec3 dmtSpectrum(float t) {
  return palette(
    t,
    vec3(0.55, 0.50, 0.62),
    vec3(0.45, 0.45, 0.42),
    vec3(1.0, 1.0, 1.0),
    vec3(0.05, 0.33, 0.67)
  );
}

// Ray-sphere intersection returning (tNear, tFar), or vec2(-1.0) on miss
vec2 intersectSphere(vec3 ro, vec3 rd, vec3 center, float radius) {
  vec3 oc = ro - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - radius * radius;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

// --- 3D Volumetric Cloud Density ---

float sampleCloudDensity(vec3 p, float heightFrac) {
  // Wind drift and gentle rising swirl
  vec3 q = p * 0.00042;
  q.xz += vec2(uTime * 0.0045, -uTime * 0.003);

  vec4 n1 = texture(uNoise3D, q);
  vec4 n2 = texture(uNoise3D, q * 2.6 + vec3(0.17, -uTime * 0.006, 0.41));

  // Combine low-freq billow and worley erosion
  float base = n1.r * 0.58 + n1.b * 0.28 + n1.g * 0.14;

  // Cloud vertical profile: rounded base, towering cathedral tops
  float lowCut = smoothstep(0.0, 0.18, heightFrac);
  float highCut = 1.0 - smoothstep(0.55, 1.0, heightFrac);
  float profile = lowCut * highCut;

  float d = base * profile - 0.26;
  if (d <= 0.0) return 0.0;

  // Erode edges with high-frequency turbulence
  float detail = n2.g * 0.6 + n2.a * 0.4;
  d = d - (1.0 - detail) * 0.16;
  return max(0.0, d * 2.6);
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

// --- Sky, Sacred Geometry & Galactic Space Background ---

vec3 renderSkyAndSpace(vec3 ro, vec3 rd, float alt) {
  // Smooth altitude progression factors
  float cloudClear = smoothstep(2200.0, 5200.0, alt);
  float sacredMix  = smoothstep(2400.0, 5000.0, alt) * (1.0 - 0.35 * smoothstep(14000.0, 22000.0, alt));
  float spaceMix   = smoothstep(3200.0, 9500.0, alt);
  float entityZone = smoothstep(14500.0, 20000.0, alt);

  vec3 sunDir = normalize(vec3(0.42, 0.36 + 0.25 * cloudClear, -0.83));
  float sunCos = max(0.0, dot(rd, sunDir));

  // 1. Atmospheric twilight sky transitioning to deep cosmic void
  vec3 lowHorizon = vec3(0.86, 0.36, 0.56);
  vec3 lowZenith  = vec3(0.09, 0.06, 0.26);
  float yUp = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 atmoColor = mix(lowHorizon, lowZenith, pow(clamp(rd.y + 0.15, 0.0, 1.0), 0.58));

  // Golden sun glow in atmosphere
  atmoColor += vec3(1.0, 0.72, 0.38) * pow(sunCos, 10.0) * (1.0 - 0.7 * spaceMix);
  atmoColor += vec3(1.0, 0.94, 0.82) * pow(sunCos, 140.0) * (1.0 - 0.8 * spaceMix);

  // Deep cosmic void color
  vec3 spaceVoid = vec3(0.015, 0.008, 0.035);
  vec3 sky = mix(atmoColor, spaceVoid, spaceMix);

  // 2. Multi-layer Parallax Starfield + Galactic Band
  if (spaceMix > 0.01 || rd.y > 0.05) {
    float starVis = mix(smoothstep(0.15, 0.65, rd.y) * 0.45, 1.0, spaceMix);

    // Galactic tilted plane
    vec3 galDir = rd;
    galDir.xy = rot2(0.55) * galDir.xy;
    galDir.yz = rot2(0.32) * galDir.yz;
    float band = exp(-abs(galDir.y) * 5.2);

    // Swirling galactic core glow
    float coreAngle = atan(galDir.z, galDir.x);
    float spiral = sin(coreAngle * 3.0 + length(galDir.xz) * 8.0 - uTime * 0.15) * 0.5 + 0.5;
    vec3 galGlow = mix(
      vec3(0.24, 0.09, 0.48),
      vec3(0.15, 0.65, 0.88),
      spiral
    ) * band * 0.65;

    // Bright galactic core center
    float coreSpot = pow(max(0.0, dot(rd, normalize(vec3(-0.35, 0.45, 0.82)))), 6.0);
    galGlow += vec3(1.0, 0.62, 0.86) * coreSpot * 0.75;

    // Procedural multi-scale stars
    vec3 starAccum = vec3(0.0);
    for (int layer = 0; layer < 3; layer++) {
      float scale = 110.0 + float(layer) * 95.0;
      vec3 p = rd * scale + vec3(float(layer) * 19.3) + ro * (0.00015 * float(layer + 1));
      vec3 id = floor(p);
      vec3 f = fract(p) - 0.5;
      float rnd = hash13(id);
      if (rnd > 0.962) {
        float d = length(f);
        float twinkle = 0.7 + 0.3 * sin(uTime * (2.5 + rnd * 4.0) + rnd * 40.0);
        float brightness = smoothstep(0.36, 0.02, d) * twinkle * (rnd - 0.96) * 28.0;
        vec3 sCol = mix(vec3(0.65, 0.86, 1.0), vec3(1.0, 0.75, 0.95), fract(rnd * 37.0));
        starAccum += sCol * brightness;
      }
    }

    sky += (galGlow + starAccum) * starVis;
  }

  // 3. Sacred Geometry Sky Mandala & Hyperbolic Lattice (Phase 2+)
  if (sacredMix > 0.01 && uIntensity > 0.02) {
    float theta = atan(rd.z, rd.x);
    float phi = acos(clamp(rd.y, -1.0, 1.0));

    // Kaleidoscopic 12-fold symmetry
    float kFold = 12.0 + 4.0 * entityZone;
    float a = mod(theta + uTime * 0.06, TAU / kFold) - PI / kFold;
    vec2 kp = vec2(cos(a), abs(sin(a))) * (phi * 2.2);

    // Interlocking concentric lotus / mandala rings
    float r = length(kp);
    float rings = abs(sin(r * 7.5 - uTime * 0.55));
    float lattice = abs(sin(kp.x * 14.0 + cos(kp.y * 14.0 + uTime * 0.4)));
    float geom = smoothstep(0.08, 0.0, rings) * 0.65 + smoothstep(0.09, 0.0, lattice) * 0.45;

    // Hyperbolic grid lines
    vec2 gUv = rd.xz / (abs(rd.y) + 0.22);
    gUv = rot2(uTime * 0.04) * gUv;
    vec2 grid = abs(fract(gUv * 1.4) - 0.5);
    float gridLine = smoothstep(0.035, 0.0, min(grid.x, grid.y)) * exp(-length(gUv) * 0.22);

    vec3 geomCol = dmtSpectrum(r * 0.22 + uTime * 0.08 + uResonance * 0.4);
    float boostVis = 1.0 + uBoost * 0.8;
    sky += geomCol * (geom * 0.38 + gridLine * 0.32) * sacredMix * uIntensity * boostVis;
  }

  // 4. Entity Sanctuary Aura Dome (Phase 4)
  if (entityZone > 0.01) {
    float auraWave = sin(rd.y * 18.0 - uTime * 1.1 + sin(rd.x * 9.0) * 2.0) * 0.5 + 0.5;
    vec3 auraCol = dmtSpectrum(auraWave * 0.5 + uTime * 0.05);
    sky += auraCol * entityZone * 0.14 * (0.4 + 0.6 * uIntensity);
  }

  return sky;
}

// --- Volumetric Galactic Nebula Raymarch (Space Phases) ---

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

    vec3 q = p * 0.00022 + vec3(0.0, -uTime * 0.002, 0.0);
    vec4 n = texture(uNoise3D, q);
    float dens = smoothstep(0.46, 0.88, n.r * 0.65 + n.g * 0.35);

    if (dens > 0.01) {
      float colPhase = n.b * 1.4 + t * 0.0003 + uTime * 0.04;
      vec3 nebCol = mix(
        vec3(0.12, 0.58, 0.96),
        dmtSpectrum(colPhase),
        0.55 + 0.45 * uIntensity
      );

      // Subtle glowing filaments
      float coreGlow = pow(n.a, 2.0) * 1.6;
      vec3 emit = nebCol * (0.35 + coreGlow) * dens * spaceMix;

      float alpha = 1.0 - exp(-dens * 0.28 * spaceMix);
      accum += trans * emit * alpha * 2.2;
      trans *= (1.0 - alpha * 0.45);
    }

    t += stepLen;
    stepLen *= 1.12;
  }

  return vec4(accum, 1.0 - trans);
}

// --- 3D SDF DMT Entities ---

// Signed distance to a torus
float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

// Signed distance to an octahedron
float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

// Kaleidoscopic / Hyperdimensional Entity SDF
// Returns vec2(distance, materialId)
vec2 mapEntity(vec3 localP, float radius, float eType, float seed, float glow) {
  vec3 p = localP / radius;
  float t = uTime * (0.65 + 0.25 * glow) + seed * 10.0;

  if (eType < 0.5) {
    // ARCHETYPE 0: OPHANIM SERÁFICO (Concentric eye-studded sacred rings + morphing core)
    vec3 pc = p;
    pc.xy = rot2(t * 0.5) * pc.xy;
    pc.yz = rot2(t * 0.37) * pc.yz;
    float core = mix(sdOctahedron(pc, 0.34), length(pc) - 0.24, 0.35 + 0.25 * sin(t * 1.7));

    // Ring 1
    vec3 p1 = p;
    p1.xy = rot2(t * 0.45) * p1.xy;
    p1.xz = rot2(t * 0.25) * p1.xz;
    float r1 = sdTorus(p1, vec2(0.62, 0.045));

    // Ring 2 (perpendicular)
    vec3 p2 = p;
    p2.yz = rot2(-t * 0.52 + 1.0) * p2.yz;
    p2.xy = rot2(t * 0.31) * p2.xy;
    float r2 = sdTorus(p2.xzy, vec2(0.82, 0.038));

    // Ring 3 (outer halo with pulsing eye nodes)
    vec3 p3 = p;
    p3.xz = rot2(t * 0.33) * p3.xz;
    p3.yz = rot2(0.75 + sin(t * 0.4) * 0.4) * p3.yz;
    float r3 = sdTorus(p3, vec2(1.02, 0.028));

    // Eye beads around Ring 2
    float ang = atan(p2.z, p2.x);
    float sector = TAU / 8.0;
    float aMod = mod(ang + sector * 0.5, sector) - sector * 0.5;
    vec3 eyeP = vec3(cos(aMod) * length(p2.xz) - 0.82, p2.y, sin(aMod) * length(p2.xz));
    float eyes = length(eyeP) - 0.075;

    float rings = min(min(r1, r2), r3);
    float d = min(core, min(rings, eyes));
    float mat = (d == core) ? 0.0 : ((d == eyes) ? 2.0 : 1.0);
    return vec2(d * radius, mat);

  } else if (eType < 1.5) {
    // ARCHETYPE 1: TEJEDOR FRACTAL / MACHINE ELF (Iterated kaleidoscopic folding manifold)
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
    // Inner radiant heart
    float heart = length(p) - 0.22;
    float d = min(fractalDist, heart);
    float mat = (d == heart) ? 0.0 : 1.0 + 0.5 * sin(length(q) * 2.0);
    return vec2(d * radius, mat);

  } else {
    // ARCHETYPE 2: ARQUITECTO GALÁCTICO (Double-helix totem + floating polyhedra crown)
    vec3 q = p;
    q.xz = rot2(t * 0.38) * q.xz;

    // Central crystalline spire
    float spire = sdOctahedron(vec3(q.x, q.y * 0.52, q.z), 0.38);

    // Double helix ribbons
    float hAngle = q.y * 7.5 - t * 2.0;
    vec3 h1 = vec3(q.x - cos(hAngle) * 0.46, 0.0, q.z - sin(hAngle) * 0.46);
    vec3 h2 = vec3(q.x + cos(hAngle) * 0.46, 0.0, q.z + sin(hAngle) * 0.46);
    float helix = min(length(h1.xz), length(h2.xz)) - 0.065;
    helix = max(helix, abs(q.y) - 0.95);

    // Crown halo
    vec3 hc = vec3(q.x, q.y - 0.68, q.z);
    float crown = sdTorus(hc, vec2(0.65, 0.04));

    float d = min(spire, min(helix, crown));
    float mat = (d == spire) ? 0.0 : ((d == crown) ? 2.0 : 1.0);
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

// Raymarch all active nearby entities and return vec4(rgb, hitAlpha) + outHitT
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

    // Soft outer sacred aura even on near-misses
    float aura = exp(-max(0.0, minDist) / (radius * 0.14));
    vec3 auraCol = dmtSpectrum(meta.y * 2.3 + uTime * 0.12 + meta.z * 0.5);

    if (hit) {
      outHitT = t;
      vec3 localP = ro + rd * t - center;
      vec3 n = calcEntityNormal(localP, radius, meta.x, meta.y, meta.z);
      float fresnel = pow(1.0 - max(0.0, dot(n, -rd)), 2.5);

      float colorShift = dot(n, vec3(0.4, 0.7, 0.3)) * 0.4 + length(localP) / radius * 0.6 + uTime * 0.1;
      vec3 baseCol = dmtSpectrum(colorShift + meta.y);

      if (matId < 0.5) {
        // Radiant inner core
        baseCol = mix(vec3(1.0, 0.92, 0.75), baseCol, 0.35) * (1.8 + meta.z * 1.2);
      } else if (matId > 1.5) {
        // Luminous eyes / crown nodes
        float iris = sin(length(localP) * 0.25 - uTime * 4.0) * 0.5 + 0.5;
        baseCol = mix(vec3(0.2, 1.0, 0.95), vec3(1.0, 0.35, 0.9), iris) * 1.9;
      } else {
        // Intricate iridescent body
        vec3 lightDir = normalize(vec3(0.5, 0.8, 0.3));
        float diff = max(0.15, dot(n, lightDir));
        baseCol = baseCol * (0.45 + 0.85 * diff) + auraCol * fresnel * 1.5;
      }

      finalCol = baseCol * meta.w;
      finalAlpha = meta.w;
    } else if (aura > 0.02) {
      finalCol += auraCol * aura * 0.55 * meta.w * (1.0 + meta.z);
      finalAlpha = max(finalAlpha, aura * 0.35 * meta.w);
    }
  }

  return vec4(finalCol, clamp(finalAlpha, 0.0, 1.0));
}

// --- Playable Portals & Harmonic Orbs (Analytic World-Space Rendering) ---

vec3 renderGameplayObjects(vec3 ro, vec3 rd, float maxT) {
  vec3 glow = vec3(0.0);

  // 1. Resonance Rings / Portals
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

        // Crisp glowing ring + sacred portal shimmer
        float ringCore = exp(-ringDist * 0.16);
        float outerHalo = exp(-ringDist * 0.032) * 0.45;

        // Inner swirling vortex inside portal
        float inside = smoothstep(R, R * 0.2, distFromCenter);
        vec3 rel = hitP - center;
        float ang = atan(rel.y, rel.x + rel.z);
        float vortex = (sin(ang * 6.0 + distFromCenter * 0.18 - uTime * 3.5) * 0.5 + 0.5) * inside * 0.28;

        vec3 pCol = (meta.w > 0.0)
          ? mix(vec3(0.25, 0.95, 1.0), vec3(1.0, 0.45, 0.95), sin(uTime * 2.0 + float(i)) * 0.5 + 0.5)
          : vec3(1.0, 0.85, 0.45);

        float fade = exp(-t * 0.00055);
        glow += pCol * (ringCore * 2.1 + outerHalo + vortex) * fade;
      }
    }
  }

  // 2. Harmonic Light Orbs
  for (int j = 0; j < 10; j++) {
    vec4 orb = uOrbs[j];
    if (orb.w <= 0.0) continue;

    vec3 oc = orb.xyz - ro;
    float tProj = dot(oc, rd);
    if (tProj > 1.0 && tProj < maxT) {
      float dist2 = dot(oc, oc) - tProj * tProj;
      float r = orb.w;
      float d = sqrt(max(0.0, dist2));
      if (d < r * 4.5) {
        float core = smoothstep(r * 1.15, r * 0.15, d);
        float halo = exp(-d / (r * 0.9));
        vec3 oCol = mix(vec3(1.0, 0.82, 0.35), vec3(0.35, 1.0, 0.92), sin(uTime * 3.0 + float(j)) * 0.5 + 0.5);
        float fade = exp(-tProj * 0.0007);
        glow += oCol * (core * 2.4 + halo * 0.85) * fade;
      }
    }
  }

  return glow;
}

// --- Volumetric Cloud Slab Raymarching ---

vec4 raymarchClouds(vec3 ro, vec3 rd, float maxDist, float alt, float dither) {
  // Slab bounds intersection along Y
  float tEnter = 0.0;
  float tExit = maxDist;

  if (abs(rd.y) < 1e-4) {
    if (ro.y < CLOUD_MIN_Y || ro.y > CLOUD_MAX_Y) {
      return vec4(0.0);
    }
  } else {
    float t0 = (CLOUD_MIN_Y - ro.y) / rd.y;
    float t1 = (CLOUD_MAX_Y - ro.y) / rd.y;
    tEnter = max(0.0, min(t0, t1));
    tExit = min(maxDist, max(t0, t1));
  }

  if (tExit <= tEnter) return vec4(0.0);

  // Cap march span to keep frame times super responsive
  float span = min(tExit - tEnter, 4800.0);
  if (span <= 1.0) return vec4(0.0);

  float cloudClear = smoothstep(2200.0, 5200.0, alt);
  vec3 sunDir = normalize(vec3(0.42, 0.36 + 0.25 * cloudClear, -0.83));
  float cosTheta = dot(rd, sunDir);
  float phase = mix(hgPhase(cosTheta, 0.55), hgPhase(cosTheta, -0.25), 0.35);

  const int STEPS = 28;
  float stepLen = span / float(STEPS);
  float t = tEnter + dither * stepLen;

  vec3 accumLight = vec3(0.0);
  float transmittance = 1.0;

  vec3 sunCol = vec3(1.0, 0.78, 0.54) * 1.85;
  vec3 ambTop = vec3(0.48, 0.42, 0.88);
  vec3 ambBot = vec3(0.32, 0.14, 0.42);

  for (int i = 0; i < STEPS; i++) {
    if (transmittance < 0.03) break;

    vec3 pos = ro + rd * t;
    float hFrac = clamp((pos.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
    float dens = sampleCloudDensity(pos, hFrac);

    if (dens > 0.004) {
      // Fast 1-step directional shadow sample toward sun
      vec3 sunPos = pos + sunDir * 190.0;
      float sunH = clamp((sunPos.y - CLOUD_MIN_Y) / (CLOUD_MAX_Y - CLOUD_MIN_Y), 0.0, 1.0);
      float sunDens = sampleCloudDensity(sunPos, sunH);
      float shadow = exp(-sunDens * 1.45);

      // Ambient vertical gradient + psychedelic iridescent cloud rim
      vec3 amb = mix(ambBot, ambTop, hFrac);
      vec3 irid = dmtSpectrum(hFrac * 0.8 + dens * 0.4 + uTime * 0.04 + pos.x * 0.00015);
      amb = mix(amb, irid, 0.35 * uIntensity);

      vec3 scatter = amb * 0.65 + sunCol * shadow * (0.45 + 1.4 * phase);
      // Warm golden / violet emission boost inside dense sunlit billows
      scatter += irid * pow(shadow, 2.0) * 0.25 * uIntensity;

      float stepAlpha = 1.0 - exp(-dens * stepLen * 0.0022);
      accumLight += transmittance * scatter * stepAlpha;
      transmittance *= (1.0 - stepAlpha);
    }

    t += stepLen;
  }

  // Distance fog blend near horizon
  float distFade = exp(-tEnter * 0.00012);
  return vec4(accumLight * distFade, (1.0 - transmittance) * distFade);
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

  // Subtle hyperspace chromatic aberration when boosting or high resonance
  float abAmount = (uBoost * 0.009 + uResonance * 0.003 * uIntensity);
  vec2 dirOffset = screen * abAmount;

  float fovScale = tan(radians(uFov) * 0.5);
  vec3 rd = normalize(
    uCamForward +
    uCamRight * (screen.x * fovScale) +
    uCamUp * (screen.y * fovScale)
  );

  float dither = hash12(gl_FragCoord.xy + fract(uTime) * 137.0);
  float alt = uCamPos.y;
  float spaceMix = smoothstep(3200.0, 9500.0, alt);

  // 1. Background sky, stars, sacred geometry
  vec3 col = renderSkyAndSpace(uCamPos, rd, alt);

  // 2. Raymarch 3D SDF DMT Entities
  float entityHitT = 6500.0;
  vec4 entCol = renderEntities(uCamPos, rd, entityHitT, entityHitT);

  // 3. Volumetric Galactic Nebula (behind/around entities)
  vec4 nebCol = raymarchNebula(uCamPos, rd, spaceMix, entityHitT, dither);
  col = col * (1.0 - nebCol.a) + nebCol.rgb;

  // Composite entities over nebula/sky
  col = mix(col, entCol.rgb, entCol.a);
  if (entCol.a < 0.99) {
    col += entCol.rgb * (1.0 - entCol.a) * 0.45;
  }

  // 4. Playable Portals & Harmonic Orbs
  vec3 objGlow = renderGameplayObjects(uCamPos, rd, entityHitT);
  col += objGlow;

  // 5. Volumetric Clouds (composited properly by distance)
  vec4 clouds = raymarchClouds(uCamPos, rd, entityHitT, alt, dither);
  col = col * (1.0 - clouds.a) + clouds.rgb;

  // 6. Resonance Shockwave Pulse (F key)
  if (uPulseAlpha > 0.01) {
    vec2 sp = intersectSphere(uCamPos, rd, uPulseOrigin, uPulseRadius);
    if (sp.y > 0.0) {
      float shellT = (sp.x > 0.0) ? sp.x : sp.y;
      if (shellT < entityHitT) {
        vec3 hitP = uCamPos + rd * shellT;
        vec3 n = normalize(hitP - uPulseOrigin);
        float pattern = sin(n.x * 24.0 + uTime * 6.0) * sin(n.y * 24.0) * sin(n.z * 24.0);
        float rim = pow(1.0 - abs(dot(n, rd)), 2.0);
        vec3 pCol = dmtSpectrum(pattern * 0.5 + uTime * 0.3);
        col += pCol * (0.45 + rim * 1.4) * uPulseAlpha;
      }
    }
  }

  // 7. Hyperspace speed streaks during boost
  if (uBoost > 0.05) {
    float radial = length(screen);
    float ang = atan(screen.y, screen.x);
    float streak = pow(max(0.0, sin(ang * 42.0 + floor(uTime * 18.0) * 1.7)), 10.0);
    float edgeMask = smoothstep(0.32, 1.15, radial);
    vec3 streakCol = mix(vec3(0.4, 0.95, 1.0), vec3(1.0, 0.45, 0.95), fract(ang));
    col += streakCol * streak * edgeMask * uBoost * 0.65;
  }

  // Subtle chromatic edge tint on boost
  if (abAmount > 0.001) {
    float edge = smoothstep(0.4, 1.4, length(screen));
    col.r += col.r * edge * abAmount * 14.0;
    col.b += col.b * edge * abAmount * 18.0;
  }

  // Vignette & ACES Filmic Tone Mapping
  float vig = 1.0 - 0.28 * dot(ndc, ndc);
  col *= vig;
  col = acesFilm(col);
  col = pow(col, vec3(1.0 / 2.2));

  fragColor = vec4(col, 1.0);
}
`;
