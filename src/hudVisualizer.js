/**
 * Ultra-lightweight 2D audio spectrum visualizer (16 neon bars) synced to
 * live Web Audio sub-bass/mid/high energy without touching WebGL2 shaders.
 */
export class SpectrumHUD {
  constructor(barCount = 16) {
    this.barCount = barCount;
    this.canvas = null;
    this.ctx = null;
  }

  mount(container) {
    if (!container || this.canvas) return;
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 28;
    c.className = "spectrum-canvas";
    c.setAttribute("aria-hidden", "true");
    container.appendChild(c);
    this.canvas = c;
    this.ctx = c.getContext("2d");
  }

  draw(audio, timeSec) {
    if (!this.ctx || !this.canvas) return;
    const { width: w, height: h } = this.canvas;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    const gap = 2;
    const bw = (w - gap * (this.barCount - 1)) / this.barCount;
    for (let i = 0; i < this.barCount; i++) {
      const t = i / (this.barCount - 1);
      // Blend live bass/mid/high across spectrum bands
      const bandEnergy =
        t < 0.35
          ? audio.bass
          : t < 0.72
            ? audio.mid
            : audio.high;
      const wave = 0.7 + 0.3 * Math.sin(timeSec * 8.0 + i * 0.65);
      const val = Math.min(1, Math.max(0.12, bandEnergy * wave * 1.15));
      const bh = Math.max(3, val * (h - 2));
      const x = i * (bw + gap);
      const y = h - bh;

      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, "#5ef2ff");
      grad.addColorStop(0.55, "#e478ff");
      grad.addColorStop(1, "#ffd479");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, bw, bh);
    }
  }
}
