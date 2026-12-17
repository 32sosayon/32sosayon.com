const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function len3(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalize3(v) {
  const l = len3(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function terrainProxy(x, z, seed) {
  let px = x * 0.00072 + seed * 8.71;
  let pz = z * 0.00072 + seed * 4.93;
  let amp = 1;
  let sum = 0;
  let norm = 0;

  for (let i = 0; i < 4; i += 1) {
    const ix = Math.floor(px);
    const iz = Math.floor(pz);
    const fx = px - ix;
    const fz = pz - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz);
    const b = hash2(ix + 1, iz);
    const c = hash2(ix, iz + 1);
    const d = hash2(ix + 1, iz + 1);
    const n0 = lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
    const ridge = 1 - Math.abs(n0 * 2 - 1);
    sum += lerp(n0, ridge * ridge, 0.52) * amp;
    norm += amp;

    const rx = px * 0.82 - pz * 0.57;
    const rz = px * 0.57 + pz * 0.82;
    px = rx * 2.03 + 13.1;
    pz = rz * 2.03 + 7.7;
    amp *= 0.49;
  }

  const h = sum / norm;
  return (h - 0.49) * 520 + 62;
}

export const PHASES = [
  { name: "Costa húmeda", threshold: 0 },
  { name: "Nubes vivas", threshold: 900 },
  { name: "Umbral perceptual", threshold: 4300 },
  { name: "Espacio DMT", threshold: 9200 },
  { name: "Dominio de entidades", threshold: 17800 },
];

export class CosmicWorld {
  constructor() {
    this.pos = [0, 175, 0];
    this.vel = [0, 3, -38];
    this.yaw = 0;
    this.pitch = 0.025;
    this.roll = 0;
    this.fov = 70;

    this.right = [1, 0, 0];
    this.up = [0, 1, 0];
    this.forward = [0, 0, -1];

    this.boost = 0;
    this.boostHeld = false;
    this.resonance = 0.10;
    this.trip = 0;
    this.tripVelocity = 0;
    this.breakthroughLevel = 1;

    this.orbsCollected = 0;
    this.portalsCleared = 0;
    this.combo = 0;
    this.comboTimer = 0;

    this.galaxySeed = 1;
    this.blackHolePos = [1100, 12600, -5200];
    this.blackHoleRadius = 460;
    this.blackHoleEnergy = 0.22;
    this.supernovaFlash = 0;

    this.pulseOrigin = [...this.pos];
    this.pulseRadius = 0;
    this.pulseAlpha = 0;

    this.autopilot = false;
    this.autopilotTimer = 0;

    this.portals = [];
    this.orbs = [];
    this.entities = [];
    this.shots = Array.from({ length: 6 }, () => ({
      pos: [0, 0, 0],
      vel: [0, 0, 0],
      radius: 0,
      life: 0,
    }));
    this.shotCursor = 0;

    this.lastPhaseIndex = 0;
    this.onEvent = null;

    this._seedWorld();
    this._updateCameraBasis();
  }

  _rand(slot, salt = 0) {
    const n = Math.sin((slot + 1) * 91.713 + this.galaxySeed * 57.31 + salt * 17.17) * 43758.5453;
    return n - Math.floor(n);
  }

  _seedWorld() {
    this.portals.length = 0;
    this.orbs.length = 0;
    this.entities.length = 0;

    for (let i = 0; i < 6; i += 1) this._spawnPortal(i, 520 + i * 520);
    for (let i = 0; i < 10; i += 1) this._spawnOrb(i, 230 + i * 210);

    const configs = [
      { type: 0, y: 7600, r: 360, angle: -0.4, dist: 1450 },
      { type: 1, y: 12200, r: 520, angle: 0.85, dist: 1800 },
      { type: 2, y: 18500, r: 680, angle: -1.15, dist: 1550 },
      { type: 3, y: 23500, r: 820, angle: 1.9, dist: 2100 },
    ];

    configs.forEach((cfg, i) => {
      this.entities.push({
        pos: [
          Math.sin(cfg.angle) * cfg.dist,
          cfg.y,
          -Math.cos(cfg.angle) * cfg.dist,
        ],
        radius: cfg.r,
        type: cfg.type,
        seed: this._rand(i, 4) * 10,
        glow: 0.05,
        wake: 0,
        active: 1,
      });
    });
  }

  _spawnPortal(slot, ahead = 900) {
    const side = (this._rand(slot, this.portalsCleared + 2) - 0.5) * 0.72;
    const rise = 150 + this._rand(slot, 11) * 520;
    const dist = ahead + this._rand(slot, 15) * 380;
    const ang = this.yaw + side;

    const pos = [
      this.pos[0] + Math.sin(ang) * dist,
      Math.max(190, this.pos[1] + rise),
      this.pos[2] - Math.cos(ang) * dist,
    ];

    this.portals[slot] = {
      pos,
      radius: 110 + this._rand(slot, 19) * 42,
      normal: normalize3([
        pos[0] - this.pos[0],
        pos[1] - this.pos[1],
        pos[2] - this.pos[2],
      ]),
      state: 1,
      phase: this._rand(slot, 23) * TAU,
    };
  }

  _spawnOrb(slot, ahead = 450) {
    const spread = 460 + Math.min(900, this.pos[1] * 0.02);
    this.orbs[slot] = {
      pos: [
        this.pos[0] + (this._rand(slot, this.orbsCollected + 31) - 0.5) * spread + this.forward[0] * ahead,
        Math.max(150, this.pos[1] + 25 + this._rand(slot, 37) * 390),
        this.pos[2] + (this._rand(slot, 41) - 0.5) * spread + this.forward[2] * ahead,
      ],
      radius: 18 + this._rand(slot, 43) * 12,
      active: true,
    };
  }

  _updateCameraBasis() {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    this.forward = normalize3([
      Math.sin(this.yaw) * cp,
      sp,
      -Math.cos(this.yaw) * cp,
    ]);

    let right = normalize3(cross(this.forward, [0, 1, 0]));
    let up = normalize3(cross(right, this.forward));

    if (Math.abs(this.roll) > 1e-5) {
      const c = Math.cos(this.roll);
      const s = Math.sin(this.roll);
      const r0 = right;
      const u0 = up;
      right = [
        r0[0] * c + u0[0] * s,
        r0[1] * c + u0[1] * s,
        r0[2] * c + u0[2] * s,
      ];
      up = [
        u0[0] * c - r0[0] * s,
        u0[1] * c - r0[1] * s,
        u0[2] * c - r0[2] * s,
      ];
    }

    this.right = right;
    this.up = up;
  }

  getPhaseInfo() {
    let index = 0;
    for (let i = PHASES.length - 1; i >= 0; i -= 1) {
      if (this.pos[1] >= PHASES[i].threshold) {
        index = i;
        break;
      }
    }
    return { index, name: PHASES[index].name };
  }

  getTripName() {
    if (this.trip < 0.18) return "REALIDAD ESTABLE";
    if (this.trip < 0.42) return "PERCEPCIÓN ABIERTA";
    if (this.trip < 0.68) return "UMBRAL DMT";
    if (this.trip < 0.88) return "HIPERESPACIO ORGÁNICO";
    return "RUPTURA TOTAL";
  }

  triggerPulse() {
    this.pulseOrigin = [...this.pos];
    this.pulseRadius = 12;
    this.pulseAlpha = 1;
    this.resonance = clamp(this.resonance + 0.025, 0, 1);
    if (this.onEvent) this.onEvent("pulse");
  }

  fireWeapon() {
    const s = this.shots[this.shotCursor];
    this.shotCursor = (this.shotCursor + 1) % this.shots.length;
    const speed = 1850 + this.boost * 620;
    s.pos = [
      this.pos[0] + this.forward[0] * 14,
      this.pos[1] + this.forward[1] * 14,
      this.pos[2] + this.forward[2] * 14,
    ];
    s.vel = [
      this.forward[0] * speed + this.vel[0] * 0.3,
      this.forward[1] * speed + this.vel[1] * 0.3,
      this.forward[2] * speed + this.vel[2] * 0.3,
    ];
    s.radius = 9 + this.trip * 8;
    s.life = 2.4;
    if (this.onEvent) this.onEvent("fire");
  }

  nextGalaxy() {
    this.galaxySeed += 1;
    this.supernovaFlash = 1;
    this.blackHoleEnergy = 0.28;
    this.blackHolePos = [
      this.pos[0] + (this._rand(1, this.galaxySeed) - 0.5) * 2800,
      Math.max(11000, this.pos[1] + 950),
      this.pos[2] - 4100,
    ];
    this.resonance = clamp(this.resonance + 0.18, 0, 1);
    this.trip = Math.max(this.trip, 0.82);
    this._seedWorld();
    if (this.onEvent) this.onEvent("galaxy", this.galaxySeed);
  }

  update(dt, input) {
    const step = clamp(dt, 0, 0.05);
    this.comboTimer = Math.max(0, this.comboTimer - step);
    if (this.comboTimer <= 0) this.combo = Math.max(0, this.combo - step * 0.7);

    if (this.autopilot) {
      this.autopilotTimer += step;
      const target = this.portals.find((p) => p.state > 0);
      if (target) {
        const d = normalize3([
          target.pos[0] - this.pos[0],
          target.pos[1] - this.pos[1],
          target.pos[2] - this.pos[2],
        ]);
        const targetYaw = Math.atan2(d[0], -d[2]);
        const targetPitch = Math.asin(clamp(d[1], -0.92, 0.92));
        let dy = targetYaw - this.yaw;
        while (dy > Math.PI) dy -= TAU;
        while (dy < -Math.PI) dy += TAU;
        this.yaw += dy * step * 1.25;
        this.pitch += (targetPitch - this.pitch) * step * 1.2;
        this.roll += (clamp(-dy * 0.38, -0.31, 0.31) - this.roll) * step * 3.2;
      }
    } else {
      this.yaw += input.lookDeltaX * 0.00225;
      this.pitch = clamp(this.pitch - input.lookDeltaY * 0.00225, -1.38, 1.38);
      input.lookDeltaX = 0;
      input.lookDeltaY = 0;

      if (input.keys.ArrowLeft) this.yaw -= step * 1.25;
      if (input.keys.ArrowRight) this.yaw += step * 1.25;
      if (input.keys.ArrowUp) this.pitch = clamp(this.pitch + step * 1.0, -1.38, 1.38);
      if (input.keys.ArrowDown) this.pitch = clamp(this.pitch - step * 1.0, -1.38, 1.38);
    }

    this._updateCameraBasis();

    const boostWanted = input.keys.ShiftLeft || input.keys.ShiftRight || this.boostHeld || (this.autopilot && this.resonance > 0.36);
    this.boost += ((boostWanted ? 1 : 0) - this.boost) * Math.min(1, step * 5.5);

    const moveF = (input.keys.KeyW ? 1 : 0) - (input.keys.KeyS ? 1 : 0) + (this.autopilot ? 0.82 : 0);
    const moveR = (input.keys.KeyD ? 1 : 0) - (input.keys.KeyA ? 1 : 0);
    const moveU = (input.keys.Space || input.keys.KeyE ? 1 : 0) - (input.keys.KeyC || input.keys.KeyQ ? 1 : 0);

    const progression = 1 + this.breakthroughLevel * 0.16;
    const accel = (290 + this.boost * 820) * progression;
    const thrust = [0, 0, 0];

    for (let k = 0; k < 3; k += 1) {
      thrust[k] += this.forward[k] * moveF * accel;
      thrust[k] += this.right[k] * moveR * accel * 0.68;
    }
    thrust[1] += moveU * accel * 0.76;

    if (!this.autopilot) {
      this.roll += (-moveR * 0.18 - this.roll) * Math.min(1, step * 4.8);
    }

    const drag = Math.exp(-step * lerp(1.72, 1.28, this.boost));
    for (let k = 0; k < 3; k += 1) {
      this.vel[k] = (this.vel[k] + thrust[k] * step) * drag;
      this.pos[k] += this.vel[k] * step;
    }

    if (this.pos[1] < 650) {
      const ground = terrainProxy(this.pos[0], this.pos[2], this.galaxySeed);
      const clearance = Math.max(56, ground + 12);
      if (this.pos[1] < clearance) {
        this.pos[1] = clearance;
        if (this.vel[1] < 0) this.vel[1] *= -0.08;
      }
    }

    const speed = len3(this.vel);
    const fovTarget = 69 + clamp(speed / 70, 0, 13) + this.boost * 11;
    this.fov += (fovTarget - this.fov) * Math.min(1, step * 5.2);

    const altitudeTrip = smoothstep(2600, 16500, this.pos[1]);
    const resonanceTrip = smoothstep(0.18, 0.92, this.resonance);
    const entityTrip = this.entities.reduce((m, ent) => {
      const d = Math.hypot(this.pos[0] - ent.pos[0], this.pos[1] - ent.pos[1], this.pos[2] - ent.pos[2]);
      return Math.max(m, smoothstep(1900, 180, 1900 - clamp(d, 180, 1900)));
    }, 0);

    const targetTrip = clamp(altitudeTrip * 0.72 + resonanceTrip * 0.34 + entityTrip * 0.28 + this.supernovaFlash * 0.5, 0, 1);
    const tripRate = targetTrip > this.trip ? 1.45 : 0.42;
    this.trip += (targetTrip - this.trip) * Math.min(1, step * tripRate);

    this.resonance = clamp(this.resonance - step * 0.009 + this.boost * step * 0.016, 0.06, 1);

    if (this.pulseAlpha > 0.001) {
      this.pulseRadius += step * lerp(1200, 2300, this.trip);
      this.pulseAlpha = Math.max(0, this.pulseAlpha - step * 0.68);
    }

    this.supernovaFlash = Math.max(0, this.supernovaFlash - step * 0.58);
    this.blackHoleEnergy = Math.max(0.18, this.blackHoleEnergy - step * 0.025);

    let nearestEntityDist = 99999;
    for (const ent of this.entities) {
      const d = Math.hypot(
        this.pos[0] - ent.pos[0],
        this.pos[1] - ent.pos[1],
        this.pos[2] - ent.pos[2]
      );
      nearestEntityDist = Math.min(nearestEntityDist, d);
      const prox = 1 - clamp(d / 1900, 0, 1);
      ent.wake += (prox - ent.wake) * Math.min(1, step * 2.2);
      ent.glow += (prox * 1.2 + this.pulseAlpha * 0.7 - ent.glow) * Math.min(1, step * 3.0);

      if (this.pos[1] > 9000 && ent.pos[1] < this.pos[1] - 4800) {
        const angle = this.yaw + (this._rand(Math.floor(ent.seed * 10), this.galaxySeed + 73) - 0.5) * 2.2;
        const dist = 1450 + this._rand(Math.floor(ent.seed * 13), 79) * 1600;
        ent.pos = [
          this.pos[0] + Math.sin(angle) * dist,
          this.pos[1] + 1100 + this._rand(Math.floor(ent.seed * 17), 83) * 3100,
          this.pos[2] - Math.cos(angle) * dist,
        ];
        ent.type = (ent.type + 1) % 4;
      }
    }

    for (let i = 0; i < this.portals.length; i += 1) {
      const p = this.portals[i];
      const d = Math.hypot(this.pos[0] - p.pos[0], this.pos[1] - p.pos[1], this.pos[2] - p.pos[2]);
      if (p.state > 0 && d < p.radius * 1.05) {
        p.state = -1;
        this.portalsCleared += 1;
        this.combo += 1;
        this.comboTimer = 3.4;
        this.resonance = clamp(this.resonance + 0.15 + Math.min(0.08, this.combo * 0.008), 0, 1);
        this.breakthroughLevel = clamp(1 + this.portalsCleared * 0.035 + this.orbsCollected * 0.008, 1, 2.2);
        for (let k = 0; k < 3; k += 1) this.vel[k] += this.forward[k] * 110;
        this.vel[1] += 72;
        if (this.onEvent) this.onEvent("portal", this.portalsCleared);
      } else if (d > 4200 || p.pos[1] < this.pos[1] - 1200) {
        this._spawnPortal(i, 720 + this._rand(i, this.portalsCleared + 91) * 1000);
      }
    }

    for (let i = 0; i < this.orbs.length; i += 1) {
      const o = this.orbs[i];
      const dx = this.pos[0] - o.pos[0];
      const dy = this.pos[1] - o.pos[1];
      const dz = this.pos[2] - o.pos[2];
      const d = Math.hypot(dx, dy, dz);

      if (this.pulseAlpha > 0.08 && d < 1350) {
        const pull = (step * 470 * this.pulseAlpha) / Math.max(70, d);
        o.pos[0] += dx * pull;
        o.pos[1] += dy * pull;
        o.pos[2] += dz * pull;
      }

      if (d < o.radius + 42) {
        this.orbsCollected += 1;
        this.combo += 0.35;
        this.comboTimer = 2.2;
        this.resonance = clamp(this.resonance + 0.045, 0, 1);
        this._spawnOrb(i, 420 + this._rand(i, this.orbsCollected + 97) * 780);
        if (this.onEvent) this.onEvent("orb", this.orbsCollected);
      } else if (d > 2900 || o.pos[1] < this.pos[1] - 800) {
        this._spawnOrb(i, 340 + this._rand(i, this.orbsCollected + 101) * 780);
      }
    }

    for (const shot of this.shots) {
      if (shot.life <= 0) continue;
      shot.life -= step;
      shot.pos[0] += shot.vel[0] * step;
      shot.pos[1] += shot.vel[1] * step;
      shot.pos[2] += shot.vel[2] * step;

      const d = Math.hypot(
        shot.pos[0] - this.blackHolePos[0],
        shot.pos[1] - this.blackHolePos[1],
        shot.pos[2] - this.blackHolePos[2]
      );

      if (d < this.blackHoleRadius * 2.0) {
        shot.life = 0;
        this.blackHoleEnergy += 0.27;
        this.resonance = clamp(this.resonance + 0.04, 0, 1);
        if (this.blackHoleEnergy >= 1.26) this.nextGalaxy();
        else if (this.onEvent) this.onEvent("bh_hit");
      }
    }

    const bh = [
      this.blackHolePos[0] - this.pos[0],
      this.blackHolePos[1] - this.pos[1],
      this.blackHolePos[2] - this.pos[2],
    ];
    const bhDist = len3(bh);
    if (bhDist < 5200 && bhDist > this.blackHoleRadius * 0.7) {
      const pull = (3400000 / (bhDist * bhDist + 90000)) * step;
      const d = normalize3(bh);
      this.vel[0] += d[0] * pull;
      this.vel[1] += d[1] * pull;
      this.vel[2] += d[2] * pull;
    } else if (bhDist <= this.blackHoleRadius * 0.72) {
      this.nextGalaxy();
    }

    const phase = this.getPhaseInfo();
    if (phase.index !== this.lastPhaseIndex) {
      this.lastPhaseIndex = phase.index;
      if (this.onEvent) this.onEvent("phase", phase.name);
    }

    return {
      speed,
      nearestEntityDist,
      phase,
      trip: this.trip,
      tripName: this.getTripName(),
    };
  }
}
