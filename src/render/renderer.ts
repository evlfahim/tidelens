// TideLens Canvas 2D renderer: beam trail, water shimmer, prisms, HUD.

import type { Beam, Prism } from '../core/ray';
import type { Level } from '../core/level';
import type { ScoreState } from '../core/score';
import { totalScore, currentBonus } from '../core/score';

export interface RenderState {
  level: Level;
  beams: Beam[];
  score: ScoreState;
  time: number;      // seconds elapsed (drives shimmer animation)
  cameraX: number;   // world x at left edge of viewport
  status?: 'playing' | 'won' | 'lost' | 'paused';
  message?: string;
  levelIndex?: number;
}

const PRISM_COLORS: Record<Prism['kind'], string> = {
  refract: '#4fd1ff',
  reflect: '#ffd166',
  lens: '#b388ff',
  splitter: '#ff7ad9',
};

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    if (this.canvas.style) {
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  get width(): number { return this.canvas.width / (Math.min(window.devicePixelRatio || 1, 2)); }
  get height(): number { return this.canvas.height / (Math.min(window.devicePixelRatio || 1, 2)); }

  draw(state: RenderState): void {
    const { ctx } = this;
    const w = this.width;
    const h = this.height;
    const cam = state.cameraX;

    this.drawWater(w, h, state.time);

    ctx.save();
    ctx.translate(-cam, 0);
    this.drawCurrents(state);
    this.drawWalls(state);
    this.drawGoal(state);
    this.drawPrisms(state);
    this.drawBeams(state);
    ctx.restore();

    this.drawHUD(state, w);

    if (state.status === 'paused' || state.status === 'won' || state.status === 'lost') {
      this.drawOverlay(state, w, h);
    }
  }

  // --- background ---

  private drawWater(w: number, h: number, time: number): void {
    const { ctx } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#06283d');
    grad.addColorStop(0.5, '#0a3a55');
    grad.addColorStop(1, '#06283d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // shimmer lines
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#7fe3ff';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const yBase = (h / 7) * (i + 1);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = yBase + Math.sin(x * 0.02 + time * 1.4 + i * 1.7) * 6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- world ---

  private drawCurrents(state: RenderState): void {
    const { ctx } = this;
    for (const c of state.level.currents) {
      ctx.save();
      ctx.fillStyle = 'rgba(80, 200, 255, 0.10)';
      ctx.strokeStyle = 'rgba(127, 227, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      // flow arrows
      const mag = Math.hypot(c.dx, c.dy);
      if (mag > 0) {
        const ux = c.dx / mag, uy = c.dy / mag;
        ctx.strokeStyle = 'rgba(127, 227, 255, 0.7)';
        ctx.fillStyle = 'rgba(127, 227, 255, 0.7)';
        ctx.lineWidth = 2;
        const steps = 3;
        for (let i = 0; i < steps; i++) {
          const t = (i + 1) / (steps + 1);
          const ax = c.x - c.w / 2 + c.w * t;
          const ay = c.y;
          const len = 18;
          ctx.beginPath();
          ctx.moveTo(ax - ux * len / 2, ay - uy * len / 2);
          ctx.lineTo(ax + ux * len / 2, ay + uy * len / 2);
          ctx.stroke();
          const hx = ax + ux * len / 2, hy = ay + uy * len / 2;
          const px = -uy, py = ux;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - ux * 8 + px * 5, hy - uy * 8 + py * 5);
          ctx.lineTo(hx - ux * 8 - px * 5, hy - uy * 8 - py * 5);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawWalls(state: RenderState): void {
    const { ctx } = this;
    for (const w of state.level.walls) {
      ctx.save();
      ctx.fillStyle = '#12303f';
      ctx.strokeStyle = '#2b5a75';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(w.x - w.w / 2, w.y - w.h / 2, w.w, w.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawGoal(state: RenderState): void {
    const { ctx } = this;
    const g = state.level.goal;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 3);
    ctx.save();
    ctx.fillStyle = `rgba(120, 255, 170, ${0.18 + pulse * 0.15})`;
    ctx.strokeStyle = '#78ffaa';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#78ffaa';
    ctx.shadowBlur = 18 + pulse * 12;
    ctx.beginPath();
    ctx.roundRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawPrisms(state: RenderState): void {
    const { ctx } = this;
    for (const p of state.level.prisms) {
      const color = PRISM_COLORS[p.kind];
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(10, 40, 60, 0.85)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // inner facet lines
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - p.w / 2, p.y - p.h / 2);
      ctx.lineTo(p.x + p.w / 2, p.y + p.h / 2);
      ctx.moveTo(p.x + p.w / 2, p.y - p.h / 2);
      ctx.lineTo(p.x - p.w / 2, p.y + p.h / 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBeams(state: RenderState): void {
    const { ctx } = this;
    for (const b of state.beams) {
      if (!b.alive) continue;
      // trail
      if (b.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const n = b.trail.length;
        for (let i = 1; i < n; i++) {
          const t = i / n;
          ctx.strokeStyle = `rgba(255, 240, 180, ${t * 0.55})`;
          ctx.lineWidth = 1 + t * 3;
          ctx.beginPath();
          ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
          ctx.lineTo(b.trail[i].x, b.trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
      // head
      ctx.save();
      ctx.shadowColor = '#fff3b0';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // --- HUD ---

  private drawHUD(state: RenderState, w: number): void {
    const { ctx } = this;
    const s = state.score;
    ctx.save();
    ctx.fillStyle = 'rgba(4, 20, 32, 0.72)';
    ctx.beginPath();
    ctx.roundRect(10, 10, Math.min(w - 20, 430), 78, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(127, 227, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#e8fbff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(`Score ${totalScore(s)}`, 24, 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(state.levelIndex !== undefined ? `Level ${state.levelIndex + 1}` : '', 24, 58);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ea';
    ctx.fillText(`dist ${Math.floor(s.distance)}px`, 24, 44);
    ctx.fillText(`prisms ${s.prisms}`, 130, 44);
    ctx.fillText(`streak x${s.streak}`, 230, 44);
    ctx.fillText(`current +${currentBonus(s)}`, 330, 44);
    ctx.restore();
  }

  private drawOverlay(state: RenderState, w: number, h: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(3, 14, 24, 0.66)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8fbff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    const title = state.status === 'paused' ? 'Paused'
      : state.status === 'won' ? 'Goal reached!'
      : 'Beam lost';
    ctx.fillText(title, w / 2, h / 2 - 30);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#9fd8ea';
    const hint = state.status === 'paused' ? 'Press P or Esc to resume'
      : state.status === 'won' ? 'Press Enter for next level, R to restart'
      : 'Press R to restart';
    ctx.fillText(state.message ?? hint, w / 2, h / 2 + 14);
    if (state.status === 'won') {
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#9fd8ea';
      ctx.fillText(hint, w / 2, h / 2 + 42);
    }
    ctx.restore();
  }
}
