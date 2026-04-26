/* Grove Biome — a living canvas forest.
   Renders a small diorama (trees, shrubs, ground, critters, particles) that
   responds to "vitality" (0..1). Not true 3D, but uses layered parallax,
   ambient sway, breathing light, pseudo-dimensional shading, and occasional
   fireflies / rain to feel alive.

   Usage:
     const biome = new GroveBiome(canvas, { vitality: 0.85 });
     biome.setVitality(0.25);   // withering
     biome.start(); biome.stop();
*/
(function () {
  const TAU = Math.PI * 2;

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function hex(h, a = 1) {
    const n = parseInt(h.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }
  // simple hash-based pseudo-random
  function seeded(seed) {
    let s = seed;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  class GroveBiome {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.vitality = opts.vitality ?? 0.85;
      this.displayVitality = this.vitality;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.running = false;
      this.t = 0;
      this.mouse = { x: 0.5, y: 0.5 };
      this.seed = opts.seed ?? 42;
      this.build();
      this.resize = this.resize.bind(this);
      this.loop = this.loop.bind(this);
      window.addEventListener("resize", this.resize);
      canvas.addEventListener("mousemove", (e) => {
        const r = canvas.getBoundingClientRect();
        this.mouse.x = (e.clientX - r.left) / r.width;
        this.mouse.y = (e.clientY - r.top) / r.height;
      });
      this.resize();
    }

    setVitality(v) { this.vitality = clamp(v, 0, 1); }

    build() {
      const rng = seeded(this.seed);
      // Background mountains (far layer)
      this.hills = [];
      for (let i = 0; i < 3; i++) {
        const points = [];
        const n = 14;
        for (let j = 0; j <= n; j++) {
          points.push({
            x: j / n,
            y: 0.55 + Math.sin(j * 0.7 + i * 1.3) * 0.05 + rng() * 0.04 + i * 0.04,
          });
        }
        this.hills.push({ points, depth: i });
      }
      // Trees: mix of conifers and leafy
      this.trees = [];
      const count = 22;
      for (let i = 0; i < count; i++) {
        const z = rng(); // 0 far, 1 near
        this.trees.push({
          x: rng(),
          z,
          type: rng() < 0.55 ? "conifer" : "leafy",
          size: lerp(0.35, 1.25, z) * (0.8 + rng() * 0.6),
          sway: rng() * TAU,
          swayAmp: 0.4 + rng() * 0.6,
          hueShift: (rng() - 0.5) * 0.15,
          leafSeed: Math.floor(rng() * 1e6),
        });
      }
      this.trees.sort((a, b) => a.z - b.z);

      // Shrubs / grass tufts
      this.tufts = [];
      for (let i = 0; i < 60; i++) {
        this.tufts.push({
          x: rng(),
          z: rng() * 0.9 + 0.1,
          size: 0.6 + rng() * 0.8,
          sway: rng() * TAU,
        });
      }

      // Flowers (appear when vitality is high)
      this.flowers = [];
      for (let i = 0; i < 14; i++) {
        this.flowers.push({
          x: rng(),
          z: rng() * 0.6 + 0.4,
          color: ["#e7b3c6", "#f5c89a", "#fff2c4", "#d9bfe8"][Math.floor(rng() * 4)],
          phase: rng() * TAU,
        });
      }

      // Fireflies
      this.fireflies = [];
      for (let i = 0; i < 18; i++) {
        this.fireflies.push({
          x: rng(),
          y: rng() * 0.7 + 0.1,
          phase: rng() * TAU,
          speed: 0.3 + rng() * 0.5,
          amp: 0.02 + rng() * 0.04,
        });
      }

      // Leaves drifting
      this.leaves = [];
      for (let i = 0; i < 8; i++) {
        this.leaves.push({
          x: rng(),
          y: rng(),
          vx: (rng() - 0.5) * 0.03,
          vy: 0.01 + rng() * 0.02,
          rot: rng() * TAU,
          size: 6 + rng() * 8,
        });
      }
    }

    resize() {
      const r = this.canvas.getBoundingClientRect();
      this.w = r.width; this.h = r.height;
      this.canvas.width = this.w * this.dpr;
      this.canvas.height = this.h * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTs = performance.now();
      requestAnimationFrame(this.loop);
    }
    stop() { this.running = false; }

    loop(ts) {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.t += dt;
      this.displayVitality = lerp(this.displayVitality, this.vitality, 1 - Math.pow(0.001, dt));
      this.draw();
      requestAnimationFrame(this.loop);
    }

    // Color interpolation: dead ↔ thriving
    foliageColor(z, hueShift = 0, alpha = 1) {
      const v = this.displayVitality;
      // dead: ochre, dry: olive, thriving: moss
      const dead =    [0.75, 0.62, 0.38]; // warm tan
      const mid =     [0.46, 0.51, 0.28];
      const thriving =[0.27, 0.49, 0.22];
      const mix = v < 0.5
        ? dead.map((d, i) => lerp(d, mid[i], v * 2))
        : mid.map((m, i) => lerp(m, thriving[i], (v - 0.5) * 2));
      // depth darkening + hue shift
      const depth = 0.75 + 0.25 * z;
      const r = clamp(mix[0] * depth + hueShift * 0.2, 0, 1);
      const g = clamp(mix[1] * depth + hueShift * 0.1, 0, 1);
      const b = clamp(mix[2] * depth, 0, 1);
      return `rgba(${(r*255)|0}, ${(g*255)|0}, ${(b*255)|0}, ${alpha})`;
    }

    trunkColor(z, alpha = 1) {
      const v = this.displayVitality;
      const dead = [0.38, 0.30, 0.22];
      const alive =[0.27, 0.21, 0.15];
      const m = dead.map((d, i) => lerp(d, alive[i], v));
      const d = 0.7 + 0.3 * z;
      return `rgba(${(m[0]*d*255)|0}, ${(m[1]*d*255)|0}, ${(m[2]*d*255)|0}, ${alpha})`;
    }

    skyGradient() {
      const ctx = this.ctx;
      const v = this.displayVitality;
      const g = ctx.createLinearGradient(0, 0, 0, this.h);
      // Sky shifts from muted dusk (low vitality) to soft dawn (high)
      if (v > 0.6) {
        g.addColorStop(0, "#f8ecd1");
        g.addColorStop(0.35, "#f4dcb2");
        g.addColorStop(0.7, "#e9cfa0");
        g.addColorStop(1, "#d8c79a");
      } else if (v > 0.3) {
        g.addColorStop(0, "#e8dcc0");
        g.addColorStop(0.5, "#d5c6a5");
        g.addColorStop(1, "#b8ad8a");
      } else {
        g.addColorStop(0, "#d8cbab");
        g.addColorStop(0.5, "#b8ac8e");
        g.addColorStop(1, "#8f8670");
      }
      return g;
    }

    draw() {
      const ctx = this.ctx;
      const W = this.w, H = this.h;

      // Sky
      ctx.fillStyle = this.skyGradient();
      ctx.fillRect(0, 0, W, H);

      // Sun / moon glow
      const sunX = W * 0.75;
      const sunY = H * (0.2 + (1 - this.displayVitality) * 0.1);
      const sunR = W * 0.22;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
      const sunAlpha = 0.35 + 0.4 * this.displayVitality;
      sunGrad.addColorStop(0, `rgba(255, 242, 210, ${sunAlpha})`);
      sunGrad.addColorStop(1, "rgba(255, 242, 210, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);

      // Hills
      const hillColors = this.displayVitality > 0.5
        ? ["rgba(130, 148, 105, 0.55)", "rgba(95, 120, 80, 0.75)", "rgba(65, 90, 55, 0.95)"]
        : ["rgba(160, 150, 120, 0.55)", "rgba(120, 115, 90, 0.75)", "rgba(85, 80, 65, 0.95)"];
      this.hills.forEach((h, i) => {
        ctx.beginPath();
        const baseY = H * (0.55 + i * 0.08);
        ctx.moveTo(0, H);
        h.points.forEach((p, j) => {
          const x = p.x * W;
          const y = baseY - Math.sin(p.x * 8 + this.t * 0.05 + i) * 6 - (1 - p.y) * H * 0.1;
          if (j === 0) ctx.lineTo(0, y);
          ctx.lineTo(x, y);
        });
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = hillColors[i];
        ctx.fill();
      });

      // Ground
      const groundY = H * 0.78;
      const groundGrad = ctx.createLinearGradient(0, groundY, 0, H);
      if (this.displayVitality > 0.5) {
        groundGrad.addColorStop(0, "#6b5d3a");
        groundGrad.addColorStop(1, "#3d3520");
      } else {
        groundGrad.addColorStop(0, "#857752");
        groundGrad.addColorStop(1, "#4d4530");
      }
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, groundY, W, H - groundY);

      // Moss overlay on ground (fades with vitality)
      if (this.displayVitality > 0.2) {
        ctx.fillStyle = this.foliageColor(0.2, 0, 0.35 * this.displayVitality);
        ctx.fillRect(0, groundY, W, 8);
      }

      // Grass tufts
      this.tufts.forEach(t => {
        const gx = t.x * W;
        const gy = groundY + (1 - t.z) * 6;
        const size = t.size * 12 * (0.3 + this.displayVitality * 0.7);
        if (size < 2) return;
        const sway = Math.sin(this.t * 1.2 + t.sway) * 2;
        ctx.strokeStyle = this.foliageColor(t.z, 0, 0.8);
        ctx.lineWidth = 1.2;
        for (let b = 0; b < 4; b++) {
          ctx.beginPath();
          ctx.moveTo(gx + b * 1.6 - 3, gy);
          ctx.quadraticCurveTo(gx + b * 1.6 - 3 + sway * 0.5, gy - size * 0.6, gx + b * 1.6 - 2 + sway, gy - size);
          ctx.stroke();
        }
      });

      // Trees — sorted back to front
      this.trees.forEach(tree => this.drawTree(tree, groundY));

      // Flowers (only with decent vitality)
      if (this.displayVitality > 0.55) {
        const flowerAlpha = (this.displayVitality - 0.55) / 0.45;
        this.flowers.forEach(f => {
          const fx = f.x * W;
          const fy = groundY + (1 - f.z) * 4 - 3;
          const r = 2 + Math.sin(this.t * 0.8 + f.phase) * 0.3;
          ctx.fillStyle = hex(f.color, 0.9 * flowerAlpha);
          for (let p = 0; p < 5; p++) {
            const a = p * TAU / 5;
            ctx.beginPath();
            ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, r, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = `rgba(250, 220, 120, ${flowerAlpha})`;
          ctx.beginPath();
          ctx.arc(fx, fy, r * 0.8, 0, TAU);
          ctx.fill();
        });
      }

      // Fireflies (only when decent vitality, at dusk feel)
      if (this.displayVitality > 0.4) {
        const fAlpha = (this.displayVitality - 0.4) / 0.6;
        this.fireflies.forEach(fly => {
          const x = (fly.x + Math.sin(this.t * fly.speed + fly.phase) * fly.amp) * W;
          const y = (fly.y + Math.cos(this.t * fly.speed * 0.8 + fly.phase) * fly.amp * 1.5) * H;
          const pulse = 0.5 + 0.5 * Math.sin(this.t * 2 + fly.phase);
          ctx.fillStyle = `rgba(255, 236, 150, ${pulse * fAlpha})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.6, 0, TAU);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 240, 180, ${pulse * 0.3 * fAlpha})`;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, TAU);
          ctx.fill();
        });
      }

      // Dead leaves falling (only when withering)
      if (this.displayVitality < 0.5) {
        const lAlpha = (0.5 - this.displayVitality) / 0.5;
        this.leaves.forEach(l => {
          l.x += l.vx + Math.sin(this.t + l.rot) * 0.001;
          l.y += l.vy * 0.5;
          l.rot += 0.01;
          if (l.y > 1) { l.y = -0.05; l.x = Math.random(); }
          if (l.x > 1) l.x = 0; if (l.x < 0) l.x = 1;
          const lx = l.x * W, ly = l.y * H;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(l.rot);
          ctx.fillStyle = `rgba(180, 130, 70, ${0.7 * lAlpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, l.size, l.size * 0.4, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        });
      }

      // Vignette
      const vig = ctx.createRadialGradient(W/2, H*0.55, W*0.3, W/2, H*0.55, W*0.75);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(20, 30, 10, 0.25)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    drawTree(tree, groundY) {
      const ctx = this.ctx;
      const W = this.w;
      const x = tree.x * W;
      const scale = tree.size * (0.5 + tree.z * 1.2);
      const sway = Math.sin(this.t * 0.7 + tree.sway) * tree.swayAmp * scale;
      const baseY = groundY + (1 - tree.z) * 6;
      const trunkH = 60 * scale;
      const trunkW = 4 * scale;

      // Trunk
      ctx.fillStyle = this.trunkColor(tree.z);
      ctx.beginPath();
      ctx.moveTo(x - trunkW/2, baseY);
      ctx.lineTo(x + trunkW/2, baseY);
      ctx.lineTo(x + trunkW/4 + sway, baseY - trunkH);
      ctx.lineTo(x - trunkW/4 + sway, baseY - trunkH);
      ctx.closePath();
      ctx.fill();

      if (tree.type === "conifer") {
        // Layered triangles
        const layers = 4;
        const topY = baseY - trunkH - 70 * scale;
        for (let i = layers - 1; i >= 0; i--) {
          const t = i / (layers - 1);
          const y = lerp(baseY - trunkH * 0.3, topY, t);
          const width = lerp(44 * scale, 10 * scale, t);
          const sx = sway * (0.5 + t * 0.8);
          ctx.fillStyle = this.foliageColor(tree.z, tree.hueShift + t * 0.05);
          ctx.beginPath();
          ctx.moveTo(x - width/2 + sx, y);
          ctx.lineTo(x + width/2 + sx, y);
          ctx.lineTo(x + sx, y - 36 * scale);
          ctx.closePath();
          ctx.fill();
          // highlight
          ctx.fillStyle = this.foliageColor(tree.z, tree.hueShift + 0.15, 0.35);
          ctx.beginPath();
          ctx.moveTo(x - width/2 + sx + 3, y - 2);
          ctx.lineTo(x + sx - 2, y - 30 * scale);
          ctx.lineTo(x + sx + 2, y - 30 * scale);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Leafy canopy: cluster of circles
        const canopyY = baseY - trunkH - 20 * scale;
        const rng = seeded(tree.leafSeed);
        const clumps = 7;
        // Shadow pass
        ctx.fillStyle = this.foliageColor(tree.z, tree.hueShift - 0.05, 0.95);
        for (let i = 0; i < clumps; i++) {
          const cx = x + (rng() - 0.5) * 50 * scale + sway;
          const cy = canopyY + (rng() - 0.5) * 28 * scale;
          const cr = (16 + rng() * 14) * scale;
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, TAU);
          ctx.fill();
        }
        // Light pass (highlight side)
        ctx.fillStyle = this.foliageColor(tree.z, tree.hueShift + 0.12, 0.7);
        const rng2 = seeded(tree.leafSeed);
        for (let i = 0; i < clumps; i++) {
          const cx = x + (rng2() - 0.5) * 50 * scale + sway - 4;
          const cy = canopyY + (rng2() - 0.5) * 28 * scale - 4;
          const cr = (10 + rng2() * 9) * scale;
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, TAU);
          ctx.fill();
        }
      }

      // Ground shadow
      ctx.fillStyle = `rgba(30, 40, 20, ${0.25 + tree.z * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.3, baseY + 2, 18 * scale, 3 * scale, 0, 0, TAU);
      ctx.fill();
    }

    destroy() {
      this.stop();
      window.removeEventListener("resize", this.resize);
    }
  }

  window.GroveBiome = GroveBiome;
})();
