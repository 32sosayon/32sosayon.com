/**
 * Non-destructive frame-time probe toggled with [T].
 * Separates CPU JS time (update/audio/uniform upload) from total rAF delta
 * and computes rolling p50/p95/p99 + spike counters + 1-click JSON export.
 */
export class PerfProbe {
  constructor(maxSamples = 600) {
    this.maxSamples = maxSamples;
    this.enabled = false;
    this.samples = []; // { frameMs, cpuMs, drawMs, phase, ts }
    this._lastTs = null;
    this.el = null;
  }

  mount(parent = document.body) {
    if (this.el) return;
    const box = document.createElement("div");
    box.id = "perf-probe";
    box.className = "perf-probe hidden";
    box.innerHTML = `
      <div class="pp-head">
        <strong>PERF PROBE · F6ED8B1 BASE</strong>
        <button id="pp-export" type="button">Export JSON</button>
      </div>
      <div class="pp-grid">
        <span>p50: <b id="pp-p50">--</b></span>
        <span>p95: <b id="pp-p95">--</b></span>
        <span>p99: <b id="pp-p99">--</b></span>
        <span>CPU: <b id="pp-cpu">--</b></span>
        <span>Draw: <b id="pp-draw">--</b></span>
        <span>&gt;33ms: <b id="pp-s33">0</b></span>
      </div>
    `;
    parent.appendChild(box);
    this.el = box;

    box.querySelector("#pp-export").addEventListener("click", () => this.exportJson());
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.el) this.el.classList.toggle("hidden", !this.enabled);
    return this.enabled;
  }

  record(rafTs, cpuMs, drawMs, phaseName) {
    if (this._lastTs === null) {
      this._lastTs = rafTs;
      return;
    }
    const frameMs = rafTs - this._lastTs;
    this._lastTs = rafTs;
    if (frameMs <= 0 || frameMs > 60000) return;

    this.samples.push({
      frameMs: Number(frameMs.toFixed(2)),
      cpuMs: Number(cpuMs.toFixed(2)),
      drawMs: Number(drawMs.toFixed(2)),
      phase: phaseName,
      ts: Math.round(rafTs),
    });
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
  }

  _pct(sorted, p) {
    if (!sorted.length) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[idx];
  }

  getSummary() {
    const frames = this.samples.map((s) => s.frameMs).sort((a, b) => a - b);
    const cpus = this.samples.map((s) => s.cpuMs);
    const draws = this.samples.map((s) => s.drawMs);
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    return {
      count: frames.length,
      p50Ms: Number(this._pct(frames, 50).toFixed(1)),
      p95Ms: Number(this._pct(frames, 95).toFixed(1)),
      p99Ms: Number(this._pct(frames, 99).toFixed(1)),
      avgCpuMs: Number(avg(cpus).toFixed(2)),
      avgDrawMs: Number(avg(draws).toFixed(2)),
      spikesOver33: frames.filter((v) => v > 33.3).length,
      spikesOver50: frames.filter((v) => v > 50).length,
    };
  }

  renderHud() {
    if (!this.enabled || !this.el || this.samples.length < 2) return;
    const s = this.getSummary();
    this.el.querySelector("#pp-p50").textContent = `${s.p50Ms} ms`;
    this.el.querySelector("#pp-p95").textContent = `${s.p95Ms} ms`;
    this.el.querySelector("#pp-p99").textContent = `${s.p99Ms} ms`;
    this.el.querySelector("#pp-cpu").textContent = `${s.avgCpuMs} ms`;
    this.el.querySelector("#pp-draw").textContent = `${s.avgDrawMs} ms`;
    this.el.querySelector("#pp-s33").textContent = String(s.spikesOver33);
  }

  exportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      summary: this.getSummary(),
      samples: this.samples,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `perf-probe-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
