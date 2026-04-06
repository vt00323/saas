import { useEffect, useRef } from "react";

const FADE_DELAY = 1500; // ms without movement before fading

const CursorTrail = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef({ x: -100, y: -100 });
  const smoothMouse = useRef({ x: -100, y: -100 });
  const animRef = useRef<number>(0);
  const lastMoveTime = useRef<number>(0);
  const opacity = useRef(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      lastMoveTime.current = performance.now();
      opacity.current = 1;
    };
    window.addEventListener("mousemove", onMove);

    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) {
        mouse.current = { x: t.clientX, y: t.clientY };
        lastMoveTime.current = performance.now();
        opacity.current = 1;
      }
    };
    const onTouchEnd = () => {
      mouse.current = { x: -100, y: -100 };
    };
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchend", onTouchEnd);

    const getColor = () => {
      const raw = getComputedStyle(document.documentElement)
        .getPropertyValue("--primary")
        .trim();
      return raw;
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Fade out after inactivity
      const elapsed = performance.now() - lastMoveTime.current;
      if (elapsed > FADE_DELAY) {
        opacity.current = Math.max(0, opacity.current - 0.03);
      }

      if (opacity.current <= 0) {
        animRef.current = requestAnimationFrame(animate);
        return;
      }

      // Smooth follow with easing
      smoothMouse.current.x += (mouse.current.x - smoothMouse.current.x) * 0.15;
      smoothMouse.current.y += (mouse.current.y - smoothMouse.current.y) * 0.15;

      const { x, y } = smoothMouse.current;
      const a = opacity.current;
      const hsl = getColor();

      // Outer soft glow
      const outerGrad = ctx.createRadialGradient(x, y, 0, x, y, 60);
      outerGrad.addColorStop(0, `hsla(${hsl} / ${0.12 * a})`);
      outerGrad.addColorStop(0.5, `hsla(${hsl} / ${0.05 * a})`);
      outerGrad.addColorStop(1, `hsla(${hsl} / 0)`);
      ctx.beginPath();
      ctx.arc(x, y, 60, 0, Math.PI * 2);
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // Inner bright blur
      const innerGrad = ctx.createRadialGradient(x, y, 0, x, y, 24);
      innerGrad.addColorStop(0, `hsla(${hsl} / ${0.35 * a})`);
      innerGrad.addColorStop(0.4, `hsla(${hsl} / ${0.15 * a})`);
      innerGrad.addColorStop(1, `hsla(${hsl} / 0)`);
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fillStyle = innerGrad;
      ctx.fill();

      // Core dot
      const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, 6);
      coreGrad.addColorStop(0, `hsla(${hsl} / ${0.6 * a})`);
      coreGrad.addColorStop(1, `hsla(${hsl} / 0)`);
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      animRef.current = requestAnimationFrame(animate);
    };
    animRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-[9999]"
      aria-hidden="true"
    />
  );
};

export default CursorTrail;
