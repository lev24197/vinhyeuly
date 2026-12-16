import { useEffect, useRef, useState } from 'react';
import { getCanvas2DMaxDpr, isMobileTouchDevice } from '../../three/quality';

export interface VictoryConfettiOverlayProps {
  /** Trigger celebratory burst when transitioning to true. Returns null (0 DOM, 0 RAF) when inactive or finished. */
  active: boolean;
  /** Burst duration in milliseconds before stopping RAF and unmounting cleanly. Default 2600ms. */
  durationMs?: number;
  className?: string;
}

type ParticleShape = 'rect' | 'heart' | 'diamond';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rotation: number;
  vRot: number;
  tilt: number;
  vTilt: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  color: string;
  shape: ParticleShape;
  delayMs: number;
}

const CONFETTI_COLORS = [
  '#FB7185', // rose
  '#FACC15', // gold
  '#34D399', // emerald
  '#38BDF8', // sky
  '#C084FC', // violet
  '#FB923C', // coral
  '#F472B6', // pink
  '#FEF08A', // champagne
];

const HEART_COLORS = ['#F43F5E', '#EC4899', '#FB7185', '#FBBF24'];

function drawHeartPath(ctx: CanvasRenderingContext2D, size: number): void {
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 1.15, s * 0.15, -s * 1.1, -s * 0.85, 0, -s * 0.25);
  ctx.bezierCurveTo(s * 1.1, -s * 0.85, s * 1.15, s * 0.15, 0, s * 0.85);
  ctx.closePath();
  ctx.fill();
}

function createParticles(width: number, height: number, count: number): ConfettiParticle[] {
  const particles: ConfettiParticle[] = [];
  const compactViewport = height < 480;

  for (let i = 0; i < count; i++) {
    const lane = i % 3;
    let x: number;
    let y: number;
    let vx: number;
    let vy: number;

    if (lane === 0) {
      // Left festive cannon
      x = width * (0.04 + Math.random() * 0.14);
      y = height * (0.28 + Math.random() * 0.35);
      vx = (140 + Math.random() * 240) * (width / 720);
      vy = -(220 + Math.random() * 260) * (compactViewport ? 0.72 : 0.95);
    } else if (lane === 1) {
      // Right festive cannon
      x = width * (0.82 + Math.random() * 0.14);
      y = height * (0.28 + Math.random() * 0.35);
      vx = -(140 + Math.random() * 240) * (width / 720);
      vy = -(220 + Math.random() * 260) * (compactViewport ? 0.72 : 0.95);
    } else {
      // Top celebratory shower across the full width
      x = width * (0.08 + Math.random() * 0.84);
      y = -12 - Math.random() * 48;
      vx = (Math.random() - 0.5) * 140;
      vy = 70 + Math.random() * 140;
    }

    const roll = Math.random();
    const shape: ParticleShape =
      roll < 0.28 ? 'heart' : roll < 0.42 ? 'diamond' : 'rect';
    const color =
      shape === 'heart'
        ? HEART_COLORS[i % HEART_COLORS.length]
        : CONFETTI_COLORS[i % CONFETTI_COLORS.length];

    const baseSize = compactViewport ? 6.5 : 8.5;

    particles.push({
      x,
      y,
      vx,
      vy,
      size: baseSize + Math.random() * (compactViewport ? 5 : 6.5),
      aspect: 0.45 + Math.random() * 0.38,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 7.5,
      tilt: Math.random() * Math.PI * 2,
      vTilt: 4 + Math.random() * 6,
      swayAmp: 18 + Math.random() * 34,
      swayFreq: 2.2 + Math.random() * 2.8,
      swayPhase: Math.random() * Math.PI * 2,
      color,
      shape,
      delayMs: Math.random() * 260,
    });
  }

  return particles;
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function VictoryConfettiOverlay({
  active,
  durationMs = 2600,
  className = '',
}: VictoryConfettiOverlayProps) {
  const [burstRunId, setBurstRunId] = useState<number>(() =>
    active && !isReducedMotionPreferred() ? 1 : 0
  );
  const prevActiveRef = useRef<boolean>(active);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = active;

    if (active && !wasActive) {
      if (isReducedMotionPreferred()) {
        setBurstRunId(0);
      } else {
        setBurstRunId((prev) => prev + 1);
      }
    } else if (!active) {
      setBurstRunId(0);
    }
  }, [active]);

  useEffect(() => {
    if (!active || burstRunId === 0 || typeof window === 'undefined') return;
    if (isReducedMotionPreferred()) {
      setBurstRunId(0);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, getCanvas2DMaxDpr());
    let width = window.innerWidth || 844;
    let height = window.innerHeight || 390;

    const resizeCanvas = () => {
      width = window.innerWidth || 844;
      height = window.innerHeight || 390;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const mobile = isMobileTouchDevice();
    const particleCount = mobile ? 55 : 90;
    const safeDuration = Math.max(900, durationMs);
    const fadeStartMs = safeDuration * 0.62;
    const gravity = height < 480 ? 340 : 440;
    const particles = createParticles(width, height, particleCount);

    let rafId = 0;
    let startTime = 0;
    let lastTime = 0;
    let cancelled = false;

    const step = (now: number) => {
      if (cancelled) return;
      if (startTime === 0) {
        startTime = now;
        lastTime = now;
      }

      const elapsed = now - startTime;
      if (elapsed >= safeDuration) {
        ctx.clearRect(0, 0, width, height);
        setBurstRunId(0);
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const drag = Math.pow(0.985, dt * 60);

      const globalAlpha =
        elapsed <= fadeStartMs
          ? 1
          : Math.max(0, 1 - (elapsed - fadeStartMs) / Math.max(1, safeDuration - fadeStartMs));

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (elapsed < p.delayMs) continue;

        p.vx *= drag;
        p.vy = p.vy * drag + gravity * dt;
        const swayX = Math.sin((elapsed / 1000) * p.swayFreq + p.swayPhase) * p.swayAmp;
        p.x += (p.vx + swayX) * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        p.tilt += p.vTilt * dt;

        if (p.y > height + 36) continue;

        ctx.save();
        ctx.globalAlpha = globalAlpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === 'heart') {
          const pulse = 0.72 + Math.abs(Math.cos(p.tilt * 0.65)) * 0.35;
          ctx.scale(pulse, 1);
          drawHeartPath(ctx, p.size);
        } else if (p.shape === 'diamond') {
          const half = p.size * 0.45;
          ctx.beginPath();
          ctx.moveTo(0, -half);
          ctx.lineTo(half * 0.75, 0);
          ctx.lineTo(0, half);
          ctx.lineTo(-half * 0.75, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          const flipY = Math.max(0.18, Math.abs(Math.cos(p.tilt)));
          const w = p.size;
          const h = p.size * p.aspect * flipY;
          ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [active, burstRunId, durationMs]);

  if (!active || burstRunId === 0 || isReducedMotionPreferred()) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-victory-confetti="active"
      className={`fixed inset-0 w-full h-full pointer-events-none z-[55] ${className}`}
    />
  );
}
