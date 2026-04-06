import { useEffect, useRef } from "react";

const FADE_DELAY = 1500;
const GLOW_RADIUS = 40;

const CursorTrail = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef({ x: -100, y: -100 });
  const pos = useRef({ x: -100, y: -100 });
  const animRef = useRef<number>(0);
  const lastMove = useRef<number>(0);
  const alpha = useRef(0);
  const cachedHsl = useRef("");
  const colorTick = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let w = 0, h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: MouseEvent) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;
      lastMove.current = performance.now();
      alpha.current = 1;
    };
    window.addEventListener("mousemove", onMove);

    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) {
        mouse.current.x = t.clientX;
        mouse.current.y = t.clientY;
        lastMove.current = performance.now();
        alpha.current = 1;
      }
    };
    const onTouchEnd = () => {
      mouse.current.x = -200;
      mouse.current.y = -200;
    };
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchend", onTouchEnd);

    const animate = () => {
      ctx.clearRect(0, 0, w, h);

      // Fade logic
      const elapsed = performance.now() - lastMove.current;
      if (elapsed > FADE_DELAY) {
        alpha.current = Math.max(0, alpha.current - 0.04);
      }

      if (alpha.current <= 0.01) {
        animRef.current = requestAnimationFrame(animate);
        return;
      }

      // Smooth follow
      pos.current.x += (mouse.current.x - pos.current.x) * 0.18;
      pos.current.y += (mouse.current.y - pos.current.y) * 0.18;

      const { x, y } = pos.current;
      const a = alpha.current;

      // Cache color read (every 30 frames)
      if (colorTick.current % 30 === 0) {
        cachedHsl.current = getComputedStyle(document.documentElement)
          .getPropertyValue("--primary").trim();
      }
      colorTick.current++;
      const hsl = cachedHsl.current;

      // Single radial gradient glow - much cheaper than 3 separate ones
      const grad = ctx.createRadialGradient(x, y, 0, x, y, GLOW_RADIUS);
      grad.addColorStop(0, `hsla(${hsl} / ${0.45 * a})`);
      grad.addColorStop(0.3, `hsla(${hsl} / ${0.2 * a})`);
      grad.addColorStop(0.7, `hsla(${hsl} / ${0.06 * a})`);
      grad.addColorStop(1, `hsla(${hsl} / 0)`);

      ctx.beginPath();
      ctx.arc(x, y, GLOW_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = grad;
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
