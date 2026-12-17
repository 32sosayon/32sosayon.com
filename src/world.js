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

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export const PHASES = [
  { name: "Mar de Nubes Volumétricas", minAlt: 0, jumpAlt: 550 },
  { name: "Estratosfera de Geometría Sagrada", minAlt: 3200, jumpAlt: 4200 },
  { name: "Espacio Galáctico y Nebulosas", minAlt: 8500, jumpAlt: 10500 },
  { name: "Santuario de Entidades DMT", minAlt: 17000, jumpAlt: 18500 },
];

export class CosmicWorld {
  constructor() {
    // Start just beneath the glowing volumetric clouds, looking slightly upward
    this.pos = [0, 520, 0];
    this.vel = [0, 18, -45];
    this.yaw = 0;
    this.pitch = 0.28; // tilted up toward the clouds
    this.roll = 0;
    this.fov = 74;

    this.boost = 0;
    this.resonance = 0.15;
    this.orbsCollected = 0;
    this.portalsCleared = 0;
    this.breakthroughLevel = 1.0;

    this.autopilot = false;
    this.autopilotTimer = 0;

    // Pulse wave state (F key)
    this.pulseOrigin = [0, 520, 0];
    this.pulseRadius = 0;
    this.pulseAlpha = 0;

    // Camera basis
    this.right = [1, 0, 0];
    this.up = [0, 1, 0];
    this.forward = [0, 0, -1];

    // Interactive world objects
    this.portals = [];
    this.orbs = [];
    this.entities = [];

    this.lastPhaseIndex = 0;
    this.onEvent = null;

    this._seedInitialWorld();
    this._updateCameraBasis();
  }

  _seedInitialWorld() {
    this.portals = [];
    this.orbs = [];
    this.entities = [];

    // Seed ascending spiral of Resonance Portals from clouds all the way into deep space
    for (let i = 0; i < 6; i++) {
      this._spawnPortalAhead(i, 420 + i * 620);
    }

    // Seed Harmonic Orbs along flight corridors
    for (let i = 0; i < 10; i++) {
      this._spawnOrb(i, 180 + i * 240);
    }

    // Seed 4 DMT Entities across higher altitude realms + one colossal guardian visible in the upper cloud temple
    const entityConfigs = [
      { type: 0, altOffset: 5200, radius: 420, angle: 0.0, dist: 1400 },   // Ophanim above clouds
      { type: 1, altOffset: 11200, radius: 540, angle: 1.4, dist: 1600 },  // Fractal Weaver in nebula
      { type: 2, altOffset: 18200, radius: 680, angle: -1.1, dist: 1500 }, // Galactic Architect
      { type: 0, altOffset: 22500, radius: 780, angle: 2.3, dist: 1700 },  // Elder Ophanim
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
    const angle = (slotIdx * 0.9 + Math.random() * 0.4) - 0.8;
    const dist = forwardDist + Math.random() * 320;
    const rise = 240 + Math.random() * 480;
    const px = this.pos[0] + Math.sin(this.yaw + angle * 0.35) * dist;
    const py = Math.max(650, this.pos[1] + rise);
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
      state: 1.0, // >0 active, <0 cleared
    };
  }

  _spawnOrb(slotIdx, distAhead = 450) {
    const spread = 550;
    const px = this.pos[0] + (Math.random() - 0.5) * spread + this.forward[0] * distAhead;
    const py = Math.max(450, this.pos[1] + 80 + Math.random() * 450);
    const pz = this.pos[2] + (Math.random() - 0.5) * spread + this.forward[2] * distAhead;
    this.orbs[slotIdx] = {
      pos: [px, py, pz],
      radius: 26 + Math.random() * 10,
      active: true,
    };
  }

  jumpToPhase(phaseIdx) {
    const p = PHASES[clamp(phaseIdx, 0, PHASES.length - 1)];
    this.pos[1] = p.jumpAlt;
    this.vel = [0, 45, -120];
    this.pitch = 0.22;

    // Reposition portals & orbs relative to new altitude
    for (let i = 0; i < this.portals.length; i++) {
      this._spawnPortalAhead(i, 450 + i * 520);
    }
    for (let i = 0; i < this.orbs.length; i++) {
      this._spawnOrb(i, 220 + i * 240);
    }

    // If jumping to Entity Sanctuary, ensure an entity is right ahead to greet the player
    if (phaseIdx === 3) {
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
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);

    // Forward vector
    const fx = Math.sin(this.yaw) * cp;
    const fy = sp;
    const fz = -Math.cos(this.yaw) * cp;
    this.forward = normalizeVec3([fx, fy, fz]);

    const worldUp = [0, 1, 0];
    let r = normalizeVec3(cross(this.forward, worldUp));
    let u = normalizeVec3(cross(r, this.forward));

    // Apply subtle banking roll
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

    // Steering from mouse delta or arrow keys
    if (this.autopilot) {
      this.autopilotTimer += safeDt;
      // Gently steer toward the next un-cleared portal and ascend continuously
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
      } else {
        this.yaw += Math.sin(this.autopilotTimer * 0.25) * safeDt * 0.22;
        this.pitch += (0.28 - this.pitch) * safeDt;
      }
    } else {
      this.yaw += input.lookDeltaX * 0.0024;
      this.pitch = clamp(this.pitch - input.lookDeltaY * 0.0024, -1.42, 1.42);
      input.lookDeltaX = 0;
      input.lookDeltaY = 0;

      // Keyboard yaw/pitch assist with arrow keys
      if (input.keys["ArrowLeft"]) this.yaw -= safeDt * 1.4;
      if (input.keys["ArrowRight"]) this.yaw += safeDt * 1.4;
      if (input.keys["ArrowUp"]) this.pitch = clamp(this.pitch + safeDt * 1.1, -1.42, 1.42);
      if (input.keys["ArrowDown"]) this.pitch = clamp(this.pitch - safeDt * 1.1, -1.42, 1.42);
    }

    this._updateCameraBasis();

    // Boost
    const wantsBoost = input.keys["ShiftLeft"] || input.keys["ShiftRight"] || (this.autopilot && this.resonance > 0.4);
    const targetBoost = wantsBoost ? 1.0 : 0.0;
    this.boost += (targetBoost - this.boost) * Math.min(1, safeDt * 5.0);

    // Thrust vector
    let thrust = [0, 0, 0];
    const moveFwd = (input.keys["KeyW"] ? 1 : 0) - (input.keys["KeyS"] ? 1 : 0) + (this.autopilot ? 0.9 : 0);
    const moveStrafe = (input.keys["KeyD"] ? 1 : 0) - (input.keys["KeyA"] ? 1 : 0);
    const moveUp = (input.keys["Space"] || input.keys["KeyE"] ? 1 : 0) - (input.keys["KeyC"] || input.keys["KeyQ"] ? 1 : 0);

    const accel = (340 + this.boost * 680) * this.breakthroughLevel;

    for (let k = 0; k < 3; k++) {
      thrust[k] += this.forward[k] * moveFwd * accel;
      thrust[k] += this.right[k] * moveStrafe * accel * 0.75;
    }
    thrust[1] += moveUp * accel * 0.85;

    // Gentle upward cosmic buoyancy when hovering
    if (!input.keys["KeyC"] && !input.keys["KeyQ"]) {
      thrust[1] += 28.0;
    }

    // Bank camera roll on strafe
    if (!this.autopilot) {
      const targetRoll = -moveStrafe * 0.24;
      this.roll += (targetRoll - this.roll) * Math.min(1, safeDt * 5.0);
    }

    // Integrate velocity with smooth cosmic drag
    const drag = Math.exp(-safeDt * 1.65);
    for (let k = 0; k < 3; k++) {
      this.vel[k] = (this.vel[k] + thrust[k] * safeDt) * drag;
      this.pos[k] += this.vel[k] * safeDt;
    }

    // Floor clamp above lowest cloud vista
    if (this.pos[1] < 180) {
      this.pos[1] = 180;
      if (this.vel[1] < 0) this.vel[1] = 0;
    }

    // Dynamic FOV warp
    const speed = Math.hypot(this.vel[0], this.vel[1], this.vel[2]);
    const targetFov = 72 + clamp(speed / 55, 0, 18) + this.boost * 14;
    this.fov += (targetFov - this.fov) * Math.min(1, safeDt * 6.0);

    // Update shockwave pulse
    if (this.pulseAlpha > 0.005) {
      this.pulseRadius += safeDt * 1650;
      this.pulseAlpha = Math.max(0, this.pulseAlpha - safeDt * 0.62);
    }

    // Check Portal passages & recycle distant portals ahead
    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      const dx = this.pos[0] - p.pos[0];
      const dy = this.pos[1] - p.pos[1];
      const dz = this.pos[2] - p.pos[2];
      const dist = Math.hypot(dx, dy, dz);

      if (p.state > 0 && dist < p.radius * 1.05) {
        p.state = -1.0;
        this.portalsCleared += 1;
        this.resonance = Math.min(1.0, this.resonance + 0.18);
        this.breakthroughLevel = Math.min(2.6, 1.0 + this.portalsCleared * 0.08 + this.orbsCollected * 0.02);
        // Propel player upward & forward through portal
        this.vel[0] += this.forward[0] * 180;
        this.vel[1] += Math.max(95, this.forward[1] * 180);
        this.vel[2] += this.forward[2] * 180;
        if (this.onEvent) this.onEvent("portal", this.portalsCleared);
      } else if (dist > 3800 || p.pos[1] < this.pos[1] - 900) {
        this._spawnPortalAhead(i, 750 + Math.random() * 900);
      }
    }

    // Check Harmonic Orbs collection & attraction during pulse
    for (let j = 0; j < this.orbs.length; j++) {
      const o = this.orbs[j];
      const dx = this.pos[0] - o.pos[0];
      const dy = this.pos[1] - o.pos[1];
      const dz = this.pos[2] - o.pos[2];
      const dist = Math.hypot(dx, dy, dz);

      // Pulse magnetizes nearby orbs gently toward player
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

    // Update DMT Entities proximity & continuous high-altitude spawning
    let nearestEntityDist = 99999;
    for (let eIdx = 0; eIdx < this.entities.length; eIdx++) {
      const ent = this.entities[eIdx];
      const d = Math.hypot(
        this.pos[0] - ent.pos[0],
        this.pos[1] - ent.pos[1],
        this.pos[2] - ent.pos[2]
      );
      if (d < nearestEntityDist) nearestEntityDist = d;

      // Entity glows brighter as player approaches or pulses near it
      const prox = clamp(1.0 - d / 1600, 0, 1);
      ent.glow += (prox + this.pulseAlpha * 0.7 - ent.glow) * Math.min(1, safeDt * 3.5);

      // Recycle entities far behind in deep space so the ascent never runs out of encounters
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

    // Slow resonance decay when idle, boost keeps resonance charged
    this.resonance = clamp(this.resonance - safeDt * 0.012 + this.boost * safeDt * 0.03, 0.08, 1.0);

    // Phase change notification
    const phase = this.getPhaseInfo();
    if (phase.index !== this.lastPhaseIndex) {
      this.lastPhaseIndex = phase.index;
      if (this.onEvent) this.onEvent("phase", phase.name);
    }

    return { speed, nearestEntityDist, phase };
  }
}
