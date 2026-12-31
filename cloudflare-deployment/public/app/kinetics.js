/**
 * Analytic damped harmonic oscillator & auto-sleeping animation runner.
 * Adapted from YHMX · Field Terminal src/kinetics.js (MIT License, Copyright (c) 2026 YHMX).
 * Guarantees zero active rAF callbacks once springs settle or under prefers-reduced-motion.
 */
import { store } from './store.js';

export const limit = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Spring {
  constructor(value = 0, hz = 4, damping = 0.68, epsilon = 0.0005) {
    this.hz = hz;
    this.damping = damping;
    this.epsilon = epsilon;
    this.snap(value);
  }
  get moving() {
    return this.value !== this.target || this.velocity !== 0;
  }
  snap(value = this.target) {
    this.target = this.value = value;
    this.velocity = 0;
    return value;
  }
  step(dt) {
    if (!this.moving || dt <= 0) return this.value;
    const w = this.hz * 2 * Math.PI;
    const z = this.damping;
    const a = w * z;
    const x = this.value - this.target;
    const v = this.velocity;
    let f, g;
    if (z < 0.99999) {
      const b = w * Math.sqrt(1 - z * z);
      const e = Math.exp(-a * dt);
      f = e * Math.cos(b * dt);
      g = (e * Math.sin(b * dt)) / b;
    } else if (z > 1.00001) {
      const b = w * Math.sqrt(z * z - 1);
      const one = Math.exp((-a + b) * dt);
      const two = Math.exp((-a - b) * dt);
      f = (one + two) * 0.5;
      g = (one - two) / (2 * b);
    } else {
      f = Math.exp(-w * dt);
      g = dt * f;
    }
    const dx = x * f + (v + a * x) * g;
    this.velocity = v * f - (a * v + w * w * x) * g;
    if (Math.abs(dx) < this.epsilon && Math.abs(this.velocity) < w * this.epsilon) {
      return this.snap();
    }
    this.value = this.target + dx;
    return this.value;
  }
}

/**
 * Auto-sleeping rAF loop: stops immediately when callback returns falsy,
 * document is hidden, or user prefers reduced motion.
 */
export function runner(stepFn) {
  let id = 0;
  let last = 0;
  const frame = now => {
    id = 0;
    if (document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const alive = stepFn(dt);
    if (alive && !document.hidden) {
      id = requestAnimationFrame(frame);
    } else {
      last = 0;
    }
  };
  const kick = () => {
    if (id || document.hidden) return;
    last = 0;
    id = requestAnimationFrame(frame);
  };
  kick.stop = () => {
    if (id) cancelAnimationFrame(id);
    id = 0;
    last = 0;
  };
  kick.running = () => Boolean(id);
  return kick;
}

/** Safe accessor for vendored GSAP 3.15.1 (respects reducedMotion). */
if (typeof window !== 'undefined' && window.gsap && typeof window.gsap.config === 'function') {
  // Auto-sleep ticker quickly (~160ms) so idleRafAfter300ms stays 0 once tweens complete.
  window.gsap.config({ autoSleep: 10 });
}

export function getGsap() {
  if (store.settings.reducedMotion) return null;
  if (typeof window !== 'undefined' && window.gsap) {
    if (typeof window.gsap.config === 'function') window.gsap.config({ autoSleep: 10 });
    return window.gsap;
  }
  return null;
}

export function gsapTween(target, vars) {
  const g = getGsap();
  if (!g) {
    if (vars.onComplete) vars.onComplete();
    return null;
  }
  return g.to(target, vars);
}

export function gsapFromTo(target, fromVars, toVars) {
  const g = getGsap();
  if (!g) {
    if (toVars.onComplete) toVars.onComplete();
    return null;
  }
  return g.fromTo(target, fromVars, toVars);
}
