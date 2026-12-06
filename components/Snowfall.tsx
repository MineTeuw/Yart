"use client";

import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
  alpha: number;
  sparkle: boolean;
}

export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes: Flake[] = [];
    let frame = 0;
    let running = true;

    const makeFlakes = () => {
      const count = reduced ? 40 : Math.min(150, Math.max(45, Math.floor(width / 11)));
      flakes = Array.from({ length: count }, () => {
        const radius = Math.random() * 1.9 + 0.5;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          radius,
          speed: reduced ? 0 : Math.random() * 0.55 + 0.18,
          drift: Math.random() * 0.5 - 0.25,
          phase: Math.random() * Math.PI * 2,
          alpha: Math.random() * 0.55 + 0.15,
          sparkle: radius > 1.65 && Math.random() > 0.55,
        };
      });
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      makeFlakes();
    };

    const drawSparkle = (flake: Flake) => {
      const { x, y, radius, alpha } = flake;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-radius * 2.1, 0);
      ctx.lineTo(radius * 2.1, 0);
      ctx.moveTo(0, -radius * 2.1);
      ctx.lineTo(0, radius * 2.1);
      ctx.stroke();
      ctx.restore();
    };

    const tick = () => {
      if (!running) return;
      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        if (!reduced) {
          flake.phase += 0.008;
          flake.y += flake.speed;
          flake.x += flake.drift + Math.sin(flake.phase) * 0.28;
          if (flake.y > height + 8) {
            flake.y = -8;
            flake.x = Math.random() * width;
          }
          if (flake.x > width + 8) flake.x = -8;
          if (flake.x < -8) flake.x = width + 8;
        }

        if (flake.sparkle) {
          drawSparkle(flake);
        } else {
          ctx.beginPath();
          ctx.fillStyle = `rgba(255,255,255,${flake.alpha})`;
          ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reduced) frame = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(frame);
      } else if (!reduced) {
        running = true;
        frame = requestAnimationFrame(tick);
      }
    };

    resize();
    tick();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />;
}
