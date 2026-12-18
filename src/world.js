function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function normalizeVec3(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function hash12(px, py) {
  let x = Math.sin(px * 127.1 + py * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function valueNoise2D(px, py) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash12(ix, iy);
  const b = hash12(ix + 1, iy);
  const c = hash12(ix, iy + 1);
  const d = hash12(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export const PHASES = [
  { name: "Bahía 32 · De Pariseo (Costa Neón)", minAlt: 0, jumpAlt: 185 },
  { name: "Nubes Volumétricas & Láser 360°", minAlt: 780, jumpAlt: 1650 },
  { name: "Espacio Galáctico y Agujero Negro", minAlt: 6500, jumpAlt: 10500 },
  { name: "Titanes Cósmicos · Sube el Pulso", minAlt: 17000, jumpAlt: 18500 },
];

export class CosmicWorld {
  constructor() {
    // Start overlooking photorealistic coastal terrain & ocean with clouds overhead
    this.pos = [0, 185, 0];
    this.vel = [0, 6, -42];
    this.yaw = 0;
    this.pitch = 0.04;
    this.roll = 0;
    this.fov = 72;

    this.boost = 0;
    this.resonance = 0.18;
    this.orbsCollected = 0;
    this.portalsCleared = 0;
    this.breakthroughLevel = 1.0;

    this.galaxySeed = 1;
    this.blackHolePos = [0, 12200, -4200];
    this.blackHoleRadius = 420;
    this.blackHoleEnergy = 0.25;
    this.supernovaFlash = 0.0;

    this.autopilot = false;
    this.autopilotTimer = 0;

    // Pulse wave state (F key)
    this.pulseOrigin = [0, 185, 0];
    this.pulseRadius = 0;
    this.pulseAlpha = 0;

    // Camera basis
    this.right = [1, 0, 0];
    this.up = [0, 1, 0];
    this.forward = [0, 0, -1];

    // Interactive objects
    this.portals = [];
    this.orbs = [];
    this.entities = [];
    this.weaponMode = 0; // 0=PLASMA, 1=GRAV_CANNON, 2=DEMBOW_PULSE
    this.weaponNames = ["PLASMA", "GRAV-CAÑÓN", "ONDA DEMBOW"];
    this.shots = Array.from({ length: 6 }, () => ({
      pos: [0, 0, 0],
      vel: [0, 0, 0],
      radius: 0,
      life: 0,
      power: 0.35,
    }));
    this.shotCursor = 0;

    this.lastPhaseIndex = 0;
    this.onEvent = null;

    this._seedInitialWorld();
    this._updateCameraBasis();
  }

  // Approximate terrain floor matching shader ridge scale for safe flight clearance
  sampleMinClearanceY(x, z) {
    let px = x * 0.00085 + this.galaxySeed * 17.3;
    let pz = z * 0.00085 + this.galaxySeed * 9.1;
    let h = 0;
    let amp = 1.0;
    for (let i = 0; i < 3; i++) {
      const n = valueNoise2D(px, pz);
      const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
      h += (n * 0.45 + ridge * ridge * 0.55) * amp;
      const nx = 0.8 * px - 0.6 * pz;
      const nz = 0.6 * px + 0.8 * pz;
      px = nx * 2.07 + 13.7;
      pz = nz * 2.07 + 29.1;
      amp *= 0.48;
    }
    const approx = (h - 0.88) * 340.0 + 55.0;
    return Math.max(52.0, approx + 14.0);
  }

  _seedInitialWorld() {
    this.portals = [];
    this.orbs = [];
    this.entities = [];

    for (let i = 0; i < 6; i++) {
      this._spawnPortalAhead(i, 420 + i * 620);
    }

    for (let i = 0; i < 10; i++) {
      this._spawnOrb(i, 180 + i * 240);
    }

    const entityConfigs = [
      { type: 0, altOffset: 5400, radius: 420, angle: 0.25, dist: 1500 },
      { type: 1, altOffset: 11200, radius: 520, angle: 1.35, dist: 1650 },
      { type: 2, altOffset: 18400, radius: 640, angle: -0.95, dist: 1450 },
      { type: 0, altOffset: 22800, radius: 740, angle: 2.1, dist: 1700 },
    ];

    entityConfigs.forEach((cfg, idx) => {
      this.entities.push({
        pos: [
          Math.sin(cfg.angle) * cfg.dist,
          cfg.altOffset,
          -Math.cos(cfg.angle) * cfg.dist,
        ],
        radius: cfg.radius,
        type: cfg.type,
        seed: idx * 1.37 + 0.42,
        glow: 0.3,
        active: 1.0,
      });
    });
  }

  _spawnPortalAhead(slotIdx, forwardDist = 900) {
    const angle = slotIdx * 0.85 + Math.random() * 0.4 - 0.7;
    const dist = forwardDist + Math.random() * 320;
    const rise = 160 + Math.random() * 440;
    const px = this.pos[0] + Math.sin(this.yaw + angle * 0.35) * dist;
    const py = Math.max(220, this.pos[1] + rise);
    const pz = this.pos[2] - Math.cos(this.yaw + angle * 0.35) * dist;

    const normal = normalizeVec3([
      px - this.pos[0],
      py - this.pos[1],
      pz - this.pos[2],
    ]);

    this.portals[slotIdx] = {
      pos: [px, py, pz],
      radius: 135 + Math.random() * 35,
      normal,
      state: 1.0,
    };
  }

  _spawnOrb(slotIdx, distAhead = 450) {
    const spread = 520;
    const px = this.pos[0] + (Math.random() - 0.5) * spread + this.forward[0] * distAhead;
    const py = Math.max(180, this.pos[1] + 50 + Math.random() * 420);
    const pz = this.pos[2] + (Math.random() - 0.5) * spread + this.forward[2] * distAhead;
    this.orbs[slotIdx] = {
      pos: [px, py, pz],
      radius: 26 + Math.random() * 10,
      active: true,
    };
  }

  cycleWeapon() {
    this.weaponMode = (this.weaponMode + 1) % this.weaponNames.length;
    if (this.onEvent) this.onEvent("weapon", this.weaponNames[this.weaponMode]);
    return this.weaponNames[this.weaponMode];
  }

  fireWeapon() {
    if (this.weaponMode === 2) {
      // Onda Dembow: instant bass shockwave + mild black hole energy bump
      this.triggerPulse();
      this.resonance = Math.min(1.0, this.resonance + 0.14);
      this.blackHoleEnergy += 0.12;
      if (this.onEvent) this.onEvent("fire");
      return;
    }
    const isHeavy = this.weaponMode === 1;
    const s = this.shots[this.shotCursor];
    this.shotCursor = (this.shotCursor + 1) % this.shots.length;
    const speed = isHeavy ? 1450 : 2100;
    s.pos = [
      this.pos[0] + this.forward[0] * 18,
      this.pos[1] + this.forward[1] * 18 - 2,
      this.pos[2] + this.forward[2] * 18,
    ];
    s.vel = [
      this.forward[0] * speed + this.vel[0] * 0.3,
      this.forward[1] * speed + this.vel[1] * 0.3,
      this.forward[2] * speed + this.vel[2] * 0.3,
    ];
    s.radius = isHeavy ? 24 : 12;
    s.power = isHeavy ? 0.65 : 0.35;
    s.life = isHeavy ? 3.2 : 2.6;
    if (this.onEvent) this.onEvent("fire");
  }

  nextGalaxy() {
    this.galaxySeed += 1;
    this.blackHoleEnergy = 0.28;
    this.supernovaFlash = 1.0;
    this.blackHolePos = [
      this.pos[0] + (Math.random() - 0.5) * 3200,
      Math.max(10500, this.pos[1] + 1200),
      this.pos[2] - 3800,
    ];
    this.triggerPulse();
    if (this.onEvent) this.onEvent("galaxy", this.galaxySeed);
  }

  jumpToPhase(phaseIdx) {
    const p = PHASES[clamp(phaseIdx, 0, PHASES.length - 1)];
    this.pos[1] = p.jumpAlt;
    this.vel = [0, 30, -110];
    this.pitch = phaseIdx === 0 ? 0.02 : 0.16;

    for (let i = 0; i < this.portals.length; i++) {
      this._spawnPortalAhead(i, 450 + i * 520);
    }
    for (let i = 0; i < this.orbs.length; i++) {
      this._spawnOrb(i, 220 + i * 240);
    }

    if (phaseIdx === 2) {
      // Frame the Black Hole right ahead in Galactic Space
      this.blackHolePos = [
        this.pos[0] + this.forward[0] * 3400,
        this.pos[1] + 350,
        this.pos[2] + this.forward[2] * 3400,
      ];
    } else if (phaseIdx === 3) {
      this.entities[2].pos = [
        this.pos[0] + this.forward[0] * 1450,
        this.pos[1] + 220,
        this.pos[2] + this.forward[2] * 1450,
      ];
      this.entities[3].pos = [
        this.pos[0] + this.forward[0] * 2400 + 850,
        this.pos[1] + 680,
        this.pos[2] + this.forward[2] * 2400 - 400,
      ];
    }

    this.triggerPulse();
    if (this.onEvent) this.onEvent("phase", p.name);
  }

  triggerPulse() {
    this.pulseOrigin = [...this.pos];
    this.pulseRadius = 15;
    this.pulseAlpha = 1.0;
    if (this.onEvent) this.onEvent("pulse");
  }

  getPhaseInfo() {
    let idx = 0;
    for (let i = PHASES.length - 1; i >= 0; i--) {
      if (this.pos[1] >= PHASES[i].minAlt) {
        idx = i;
        break;
      }
    }
    return { index: idx, name: PHASES[idx].name };
  }

  _updateCameraBasis() {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const fx = Math.sin(this.yaw) * cp;
    const fy = sp;
    const fz = -Math.cos(this.yaw) * cp;
    this.forward = normalizeVec3([fx, fy, fz]);

    const worldUp = [0, 1, 0];
    let r = normalizeVec3(cross(this.forward, worldUp));
    let u = normalizeVec3(cross(r, this.forward));

    if (Math.abs(this.roll) > 0.0001) {
      const cr = Math.cos(this.roll);
      const sr = Math.sin(this.roll);
      const r2 = [
        r[0] * cr + u[0] * sr,
        r[1] * cr + u[1] * sr,
        r[2] * cr + u[2] * sr,
      ];
      const u2 = [
        u[0] * cr - r[0] * sr,
        u[1] * cr - r[1] * sr,
        u[2] * cr - r[2] * sr,
      ];
      r = r2;
      u = u2;
    }

    this.right = r;
    this.up = u;
  }

  update(dt, input) {
    const safeDt = Math.min(dt, 0.05);

    if (this.autopilot) {
      this.autopilotTimer += safeDt;
      const targetPortal = this.portals.find((p) => p.state > 0);
      if (targetPortal) {
        const toP = normalizeVec3([
          targetPortal.pos[0] - this.pos[0],
          targetPortal.pos[1] - this.pos[1],
          targetPortal.pos[2] - this.pos[2],
        ]);
        const targetYaw = Math.atan2(toP[0], -toP[2]);
        const targetPitch = Math.asin(clamp(toP[1], -0.85, 0.85));
        let yawDiff = targetYaw - this.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

        this.yaw += yawDiff * safeDt * 1.4;
        this.pitch += (targetPitch - this.pitch) * safeDt * 1.4;
        this.roll += (clamp(-yawDiff * 0.45, -0.35, 0.35) - this.roll) * safeDt * 3.0;
      }
    } else {
      this.yaw += input.lookDeltaX * 0.0024;
      this.pitch = clamp(this.pitch - input.lookDeltaY * 0.0024, -1.42, 1.42);
      input.lookDeltaX = 0;
      input.lookDeltaY = 0;

      if (input.keys["ArrowLeft"]) this.yaw -= safeDt * 1.4;
      if (input.keys["ArrowRight"]) this.yaw += safeDt * 1.4;
      if (input.keys["ArrowUp"]) this.pitch = clamp(this.pitch + safeDt * 1.1, -1.42, 1.42);
      if (input.keys["ArrowDown"]) this.pitch = clamp(this.pitch - safeDt * 1.1, -1.42, 1.42);
    }

    this._updateCameraBasis();

    const wantsBoost = input.keys["ShiftLeft"] || input.keys["ShiftRight"] || (this.autopilot && this.resonance > 0.4);
    this.boost += ((wantsBoost ? 1.0 : 0.0) - this.boost) * Math.min(1, safeDt * 5.0);

    const thrust = [0, 0, 0];
    const moveFwd = (input.keys["KeyW"] ? 1 : 0) - (input.keys["KeyS"] ? 1 : 0) + (this.autopilot ? 0.9 : 0);
    const moveStrafe = (input.keys["KeyD"] ? 1 : 0) - (input.keys["KeyA"] ? 1 : 0);
    const moveUp = (input.keys["Space"] || input.keys["KeyE"] ? 1 : 0) - (input.keys["KeyC"] || input.keys["KeyQ"] ? 1 : 0);

    const accel = (340 + this.boost * 720) * this.breakthroughLevel;
    for (let k = 0; k < 3; k++) {
      thrust[k] += this.forward[k] * moveFwd * accel;
      thrust[k] += this.right[k] * moveStrafe * accel * 0.75;
    }
    thrust[1] += moveUp * accel * 0.85;

    // Black Hole gravitational pull when nearby
    const bhDx = this.blackHolePos[0] - this.pos[0];
    const bhDy = this.blackHolePos[1] - this.pos[1];
    const bhDz = this.blackHolePos[2] - this.pos[2];
    const bhDist = Math.hypot(bhDx, bhDy, bhDz);
    if (bhDist < 5500 && bhDist > 220) {
      const pull = (4500000 / (bhDist * bhDist + 60000)) * safeDt;
      this.vel[0] += (bhDx / bhDist) * pull;
      this.vel[1] += (bhDy / bhDist) * pull;
      this.vel[2] += (bhDz / bhDist) * pull;
    } else if (bhDist <= 280) {
      // Crossing event horizon warps into the next galaxy!
      this.nextGalaxy();
    }

    if (!this.autopilot) {
      this.roll += (-moveStrafe * 0.24 - this.roll) * Math.min(1, safeDt * 5.0);
    }

    const drag = Math.exp(-safeDt * 1.65);
    for (let k = 0; k < 3; k++) {
      this.vel[k] = (this.vel[k] + thrust[k] * safeDt) * drag;
      this.pos[k] += this.vel[k] * safeDt;
    }

    // Photorealistic terrain & ocean clearance floor
    if (this.pos[1] < 500) {
      const minY = this.sampleMinClearanceY(this.pos[0], this.pos[2]);
      if (this.pos[1] < minY) {
        this.pos[1] = minY;
        if (this.vel[1] < 0) this.vel[1] = 0;
      }
    }

    const speed = Math.hypot(this.vel[0], this.vel[1], this.vel[2]);
    const targetFov = 70 + clamp(speed / 55, 0, 18) + this.boost * 14;
    this.fov += (targetFov - this.fov) * Math.min(1, safeDt * 6.0);

    if (this.pulseAlpha > 0.005) {
      this.pulseRadius += safeDt * 1650;
      this.pulseAlpha = Math.max(0, this.pulseAlpha - safeDt * 0.62);
    }

    this.supernovaFlash = Math.max(0, this.supernovaFlash - safeDt * 0.75);
    this.blackHoleEnergy = Math.max(0.2, this.blackHoleEnergy - safeDt * 0.04);

    // Update weapon shots & check Black Hole overload explosion
    for (const s of this.shots) {
      if (s.life <= 0) continue;
      s.life -= safeDt;
      s.pos[0] += s.vel[0] * safeDt;
      s.pos[1] += s.vel[1] * safeDt;
      s.pos[2] += s.vel[2] * safeDt;

      const sBhDist = Math.hypot(
        s.pos[0] - this.blackHolePos[0],
        s.pos[1] - this.blackHolePos[1],
        s.pos[2] - this.blackHolePos[2]
      );
      if (sBhDist < this.blackHoleRadius * 2.1) {
        s.life = 0;
        this.blackHoleEnergy += s.power || 0.35;
        if (this.blackHoleEnergy >= 1.3) {
          this.nextGalaxy();
        } else if (this.onEvent) {
          this.onEvent("bh_hit");
        }
      }
    }

    // Portals
    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      const dist = Math.hypot(
        this.pos[0] - p.pos[0],
        this.pos[1] - p.pos[1],
        this.pos[2] - p.pos[2]
      );
      if (p.state > 0 && dist < p.radius * 1.05) {
        p.state = -1.0;
        this.portalsCleared += 1;
        this.resonance = Math.min(1.0, this.resonance + 0.18);
        this.breakthroughLevel = Math.min(2.6, 1.0 + this.portalsCleared * 0.08 + this.orbsCollected * 0.02);
        this.vel[0] += this.forward[0] * 180;
        this.vel[1] += Math.max(95, this.forward[1] * 180);
        this.vel[2] += this.forward[2] * 180;
        if (this.onEvent) this.onEvent("portal", this.portalsCleared);
      } else if (dist > 3800 || p.pos[1] < this.pos[1] - 900) {
        this._spawnPortalAhead(i, 750 + Math.random() * 900);
      }
    }

    // Orbs
    for (let j = 0; j < this.orbs.length; j++) {
      const o = this.orbs[j];
      const dx = this.pos[0] - o.pos[0];
      const dy = this.pos[1] - o.pos[1];
      const dz = this.pos[2] - o.pos[2];
      const dist = Math.hypot(dx, dy, dz);

      if (this.pulseAlpha > 0.1 && dist < 1200) {
        const pull = (safeDt * 420) / Math.max(60, dist);
        o.pos[0] += dx * pull;
        o.pos[1] += dy * pull;
        o.pos[2] += dz * pull;
      }

      if (dist < o.radius + 45) {
        this.orbsCollected += 1;
        this.resonance = Math.min(1.0, this.resonance + 0.07);
        this.breakthroughLevel = Math.min(2.6, 1.0 + this.portalsCleared * 0.08 + this.orbsCollected * 0.02);
        if (this.onEvent) this.onEvent("orb", this.orbsCollected);
        this._spawnOrb(j, 480 + Math.random() * 750);
      } else if (dist > 2600 || o.pos[1] < this.pos[1] - 600) {
        this._spawnOrb(j, 350 + Math.random() * 650);
      }
    }

    // Entities
    let nearestEntityDist = 99999;
    for (let eIdx = 0; eIdx < this.entities.length; eIdx++) {
      const ent = this.entities[eIdx];
      const d = Math.hypot(
        this.pos[0] - ent.pos[0],
        this.pos[1] - ent.pos[1],
        this.pos[2] - ent.pos[2]
      );
      if (d < nearestEntityDist) nearestEntityDist = d;
      const prox = clamp(1.0 - d / 1600, 0, 1);
      ent.glow += (prox + this.pulseAlpha * 0.7 - ent.glow) * Math.min(1, safeDt * 3.5);

      if (this.pos[1] > 14000 && ent.pos[1] < this.pos[1] - 4200) {
        const ang = (Math.random() - 0.5) * 2.2 + this.yaw;
        const distAhead = 1600 + Math.random() * 1400;
        ent.pos = [
          this.pos[0] + Math.sin(ang) * distAhead,
          this.pos[1] + 1800 + Math.random() * 2400,
          this.pos[2] - Math.cos(ang) * distAhead,
        ];
        ent.type = Math.floor(Math.random() * 3);
        ent.seed = Math.random() * 10;
      }
    }

    this.resonance = clamp(this.resonance - safeDt * 0.012 + this.boost * safeDt * 0.03, 0.08, 1.0);

    const phase = this.getPhaseInfo();
    if (phase.index !== this.lastPhaseIndex) {
      this.lastPhaseIndex = phase.index;
      if (this.onEvent) this.onEvent("phase", phase.name);
    }

    return { speed, nearestEntityDist, phase };
  }
}
