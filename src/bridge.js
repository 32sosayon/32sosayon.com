/**
 * Bidirectional frame-by-frame WebSocket bridge to Godot 4 (ws://127.0.0.1:8766).
 * Falls back cleanly to standalone mode when Godot is not running locally.
 */
export class GodotBridge {
  constructor(url = "ws://127.0.0.1:8766") {
    this.url = url;
    this.ws = null;
    this.connected = false;
    this.lastGodotFrame = 0;
    this.lastAckWebFrame = 0;
    this.rendererName = "webgl2_standalone";
    this.reconnectTimer = null;
    this.reconnectDelayMs = 3500;
    this.closedManually = false;
    this.onSyncStatus = null;
    this.onRemoteState = null;
  }

  connect() {
    this.closedManually = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this._scheduleReconnect();
      return;
    }

    this.ws.addEventListener("open", () => {
      this.connected = true;
      this.reconnectDelayMs = 3500;
      this.rendererName = "godot_forward_plus";
      if (this.onSyncStatus) this.onSyncStatus(true, this.rendererName);
    });

    this.ws.addEventListener("message", (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (typeof msg.godot_frame === "number") {
          this.lastGodotFrame = msg.godot_frame;
        }
        if (typeof msg.ack_web_frame === "number") {
          this.lastAckWebFrame = msg.ack_web_frame;
        }
        if (this.onRemoteState) this.onRemoteState(msg);
      } catch {
        // Ignore malformed packets
      }
    });

    this.ws.addEventListener("close", () => {
      this.connected = false;
      this.rendererName = "webgl2_standalone";
      if (this.onSyncStatus) this.onSyncStatus(false, this.rendererName);
      if (!this.closedManually) this._scheduleReconnect();
    });

    this.ws.addEventListener("error", () => {
      this.connected = false;
    });
  }

  disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  _scheduleReconnect() {
    if (this.reconnectTimer || this.closedManually) return;
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(30000, this.reconnectDelayMs * 2);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  sendFrame(frameIndex, world) {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    // Backpressure check to keep 60fps locked
    if (this.ws.bufferedAmount > 4096) return;

    this.ws.send(
      JSON.stringify({
        frame: frameIndex,
        pos: [
          Number(world.pos[0].toFixed(3)),
          Number(world.pos[1].toFixed(3)),
          Number(world.pos[2].toFixed(3)),
        ],
        yaw: Number(world.yaw.toFixed(4)),
        pitch: Number(world.pitch.toFixed(4)),
        roll: Number(world.roll.toFixed(4)),
        fov: Number((world.fov ?? 72).toFixed(3)),
        boost: Number((world.boost ?? 0).toFixed(3)),
        trip: Number((world.trip ?? world.resonance ?? 0.2).toFixed(3)),
        resonance: Number((world.resonance ?? 0.2).toFixed(3)),
        galaxySeed: world.galaxySeed,
        blackHolePos: [
          Number((world.blackHolePos?.[0] ?? 0).toFixed(3)),
          Number((world.blackHolePos?.[1] ?? 12200).toFixed(3)),
          Number((world.blackHolePos?.[2] ?? -4200).toFixed(3)),
        ],
        blackHoleEnergy: Number(world.blackHoleEnergy.toFixed(3)),
        supernovaFlash: Number(world.supernovaFlash.toFixed(3)),
      })
    );
  }
}
