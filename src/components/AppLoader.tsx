import { useEffect, useRef, useState, useCallback } from "react";

interface AppLoaderProps {
  onComplete: () => void;
}

interface Bubble {
  x: number;
  y: number;
  radius: number;
  speed: number;
  wobbleSpeed: number;
  wobbleAmp: number;
  phase: number;
  opacity: number;
}

export function AppLoader({ onComplete }: AppLoaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tiltContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const [bgOpacity, setBgOpacity] = useState<number>(1);
  const [logoScale, setLogoScale] = useState<number>(1);

  // Mouse tilt tracking
  const mouseRef = useRef({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    slosh: 0,
    lastX: 0,
    lastY: 0,
  });

  const handleComplete = useCallback(() => {
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let isCancelled = false;

    // Load logo
    const img = new Image();
    img.src = "/logo1.png";

    // Setup bubbles
    const BUBBLE_COUNT = 45;
    const bubbles: Bubble[] = [];

    const initBubbles = (w: number, h: number) => {
      bubbles.length = 0;
      for (let i = 0; i < BUBBLE_COUNT; i++) {
        bubbles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          radius: 1.2 + Math.random() * 2.6,
          speed: 0.7 + Math.random() * 1.5,
          wobbleSpeed: 2.2 + Math.random() * 3.2,
          wobbleAmp: 0.8 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          opacity: 0.35 + Math.random() * 0.55,
        });
      }
    };

    // Fill duration: 4.2s (matching Framer's fillDuration 4.5s)
    const FILL_DURATION = 4200;
    let startTime: number | null = null;
    let exitTriggered = false;

    // Mouse listener for 3D parallax and liquid sloshing
    const handleMouseMove = (e: MouseEvent) => {
      const { innerWidth, innerHeight } = window;
      const nx = (e.clientX - innerWidth / 2) / (innerWidth / 2);
      const ny = (e.clientY - innerHeight / 2) / (innerHeight / 2);

      const dx = nx - mouseRef.current.lastX;
      mouseRef.current.lastX = nx;
      mouseRef.current.lastY = ny;

      mouseRef.current.targetX = nx;
      mouseRef.current.targetY = ny;
      // Slosh reaction on mouse movement
      mouseRef.current.slosh = Math.max(-1, Math.min(1, mouseRef.current.slosh + dx * 2.2));
    };

    window.addEventListener("mousemove", handleMouseMove);

    // Update canvas resolution cleanly with device pixel ratio
    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const displayWidth = Math.min(window.innerWidth * 0.86, 500);
      const aspect = img.naturalWidth && img.naturalHeight ? img.naturalHeight / img.naturalWidth : 1184 / 3964;
      const displayHeight = displayWidth * aspect;

      canvas.width = Math.round(displayWidth * dpr);
      canvas.height = Math.round(displayHeight * dpr);

      initBubbles(canvas.width, canvas.height);
    };

    img.onload = () => {
      updateSize();
    };
    updateSize();
    window.addEventListener("resize", updateSize);

    // Main 60fps Render Loop
    const render = (timestamp: number) => {
      if (isCancelled) return;

      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;

      // Mouse smooth interpolation
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.08;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.08;
      mouseRef.current.slosh *= 0.94; // damp slosh

      // Apply 60fps hardware accelerated 3D tilt
      if (tiltContainerRef.current) {
        const tiltX = -mouseRef.current.y * 11;
        const tiltY = mouseRef.current.x * 13;
        tiltContainerRef.current.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      }

      // Calculate fill progress (0 -> 1)
      const rawProgress = Math.min(1, elapsed / FILL_DURATION);
      // Smoothstep easing for natural fluid rise
      const easedProgress = rawProgress * rawProgress * (3 - 2 * rawProgress);

      const w = canvas.width;
      const h = canvas.height;

      ctx.clearRect(0, 0, w, h);

      if (img.complete && img.naturalWidth > 0 && w > 0 && h > 0) {
        // Compute destination bounds for the logo
        const scale = Math.min((w * 0.92) / img.naturalWidth, (h * 0.82) / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = (w - dw) / 2;
        const dy = (h - dh) / 2;

        // -------------------------------------------------------------
        // 1. LAYER ONE: Empty Glass Silhouette
        // -------------------------------------------------------------
        ctx.save();
        // Faint translucent glass base
        ctx.globalAlpha = 0.15;
        ctx.drawImage(img, dx, dy, dw, dh);

        // Specular glass rim / emboss highlight
        ctx.globalAlpha = 0.08;
        ctx.filter = "brightness(2.2) contrast(1.4)";
        ctx.drawImage(img, dx - 1, dy - 1, dw, dh);
        ctx.restore();

        // -------------------------------------------------------------
        // 2. LAYER TWO: Electric Blue Liquid Fill with Waves & Bubbles
        // -------------------------------------------------------------
        const offscreen = document.createElement("canvas");
        offscreen.width = w;
        offscreen.height = h;
        const offCtx = offscreen.getContext("2d");

        if (offCtx) {
          const time = timestamp * 0.0032;

          // Liquid level rising from bottom to top
          const bottomY = dy + dh + 10;
          const topY = dy - 10;
          const targetY = bottomY - easedProgress * (bottomY - topY);

          // Slosh angle and multi-octave wave dynamics
          const sloshOffset = mouseRef.current.x * (dw * 0.04) + mouseRef.current.slosh * (dw * 0.06);
          const rippleAmp = (Math.sin(time * 2.2) * 2 + 5.5) * (1 - rawProgress * 0.25);

          // Build wave shape
          offCtx.beginPath();
          offCtx.moveTo(dx - 30, h + 30);
          offCtx.lineTo(dx - 30, targetY);

          const steps = 44;
          for (let i = 0; i <= steps; i++) {
            const px = dx - 30 + (i / steps) * (dw + 60);
            const normX = (i / steps) - 0.5; // -0.5 to 0.5
            const wave =
              Math.sin(normX * 6.5 + time * 3.6) * rippleAmp +
              Math.cos(normX * 11.2 - time * 2.4) * (rippleAmp * 0.42) +
              normX * sloshOffset;
            const py = targetY + wave;
            offCtx.lineTo(px, py);
          }

          offCtx.lineTo(dx + dw + 30, h + 30);
          offCtx.closePath();

          // Electric blue gradient (matching Framer rgb(0, 162, 255) / #00A2FF)
          const liquidGrad = offCtx.createLinearGradient(0, targetY - 20, 0, dy + dh);
          liquidGrad.addColorStop(0, "#38bdf8"); // bright cyan-electric surface
          liquidGrad.addColorStop(0.14, "#00A2FF"); // Framer exact electric blue
          liquidGrad.addColorStop(0.62, "#0080db"); // saturated azure mid-tone
          liquidGrad.addColorStop(1, "#0052ad"); // deep aquatic base
          offCtx.fillStyle = liquidGrad;
          offCtx.fill();

          // Caustic light beams & bubbles inside liquid
          offCtx.save();
          offCtx.clip();

          // Shimmering caustic light rays
          const causticGrad = offCtx.createLinearGradient(
            dx + Math.sin(time) * 50,
            targetY,
            dx + dw + Math.cos(time * 0.75) * 50,
            dy + dh
          );
          causticGrad.addColorStop(0, "rgba(255, 255, 255, 0.0)");
          causticGrad.addColorStop(0.25, "rgba(56, 189, 248, 0.16)");
          causticGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.24)");
          causticGrad.addColorStop(0.75, "rgba(0, 162, 255, 0.12)");
          causticGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");

          offCtx.fillStyle = causticGrad;
          offCtx.fillRect(dx - 30, targetY - 30, dw + 60, dh + 60);

          // Bubbles rising inside the liquid
          for (let b of bubbles) {
            b.y -= b.speed;
            const wobble = Math.sin(time * b.wobbleSpeed + b.phase) * b.wobbleAmp;
            const bx = b.x + wobble;

            // Reset bubble to bottom when reaching the liquid surface
            if (b.y < targetY + 4 || b.y < dy - 20) {
              b.y = dy + dh + Math.random() * 25;
              b.x = dx + Math.random() * dw;
            }

            // Render bubble only while submerged
            if (b.y >= targetY) {
              offCtx.beginPath();
              offCtx.arc(bx, b.y, b.radius, 0, Math.PI * 2);
              offCtx.fillStyle = `rgba(190, 235, 255, ${b.opacity * 0.75})`;
              offCtx.fill();

              // Specular glint on top-left of bubble
              offCtx.beginPath();
              offCtx.arc(bx - b.radius * 0.35, b.y - b.radius * 0.35, b.radius * 0.35, 0, Math.PI * 2);
              offCtx.fillStyle = "rgba(255, 255, 255, 0.92)";
              offCtx.fill();
            }
          }

          // Luminous foam / wave surface crest line
          offCtx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const px = dx - 30 + (i / steps) * (dw + 60);
            const normX = (i / steps) - 0.5;
            const wave =
              Math.sin(normX * 6.5 + time * 3.6) * rippleAmp +
              Math.cos(normX * 11.2 - time * 2.4) * (rippleAmp * 0.42) +
              normX * sloshOffset;
            const py = targetY + wave;
            if (i === 0) offCtx.moveTo(px, py);
            else offCtx.lineTo(px, py);
          }
          offCtx.strokeStyle = "rgba(240, 252, 255, 0.95)";
          offCtx.lineWidth = 2.6;
          offCtx.shadowColor = "#00A2FF";
          offCtx.shadowBlur = 14;
          offCtx.stroke();

          offCtx.restore(); // remove clip

          // MASK: clip liquid strictly to the logo shape!
          offCtx.globalCompositeOperation = "destination-in";
          offCtx.drawImage(img, dx, dy, dw, dh);
          offCtx.globalCompositeOperation = "source-over";

          // -------------------------------------------------------------
          // 3. Composite liquid onto main canvas with emissive bloom
          // -------------------------------------------------------------
          ctx.save();
          ctx.shadowColor = "rgba(0, 162, 255, 0.6)";
          ctx.shadowBlur = 28;
          ctx.drawImage(offscreen, 0, 0);
          ctx.restore();

          // Crisp layer
          ctx.drawImage(offscreen, 0, 0);
        }
      }

      // Check for completion to trigger the Framer exit sequence
      if (rawProgress >= 1 && !exitTriggered) {
        exitTriggered = true;
        setIsExiting(true);

        // Framer exit sequence:
        // 1. Logo scales up to 1.18x (anticipation punch out)
        // 2. Brief hold
        // 3. Logo scales down to 0 (collapses into center)
        // 4. Background overlay fades out
        // 5. Complete and unmount

        setTimeout(() => {
          setLogoScale(1.18);
        }, 50);

        setTimeout(() => {
          setLogoScale(0);
        }, 420);

        setTimeout(() => {
          setBgOpacity(0);
        }, 700);

        setTimeout(() => {
          isCancelled = true;
          handleComplete();
        }, 1150);
      }

      if (!isCancelled) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      isCancelled = true;
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", updateSize);
    };
  }, [handleComplete]);

  return (
    <div
      ref={containerRef}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        backgroundColor: "#000000",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        pointerEvents: isExiting ? "none" : "all",
        opacity: bgOpacity,
        transition: "opacity 0.45s cubic-bezier(0.4, 0, 0.2, 1)",
      }}
    >
      {/* Dynamic radial glow behind the logo */}
      <div
        style={{
          position: "absolute",
          width: "520px",
          height: "340px",
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(0, 162, 255, 0.24) 0%, rgba(0, 162, 255, 0.06) 55%, transparent 75%)",
          filter: "blur(45px)",
          pointerEvents: "none",
          transform: `scale(${logoScale})`,
          transition: isExiting ? "transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)" : "none",
        }}
      />

      {/* 3D Perspective Container for Logo */}
      <div
        style={{
          perspective: "1000px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${logoScale})`,
          transition: isExiting
            ? logoScale === 0
              ? "transform 0.42s cubic-bezier(0.4, 0, 0.2, 1)"
              : "transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1)"
            : "transform 0.15s ease-out",
        }}
      >
        <div
          ref={tiltContainerRef}
          style={{
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              width: "min(86vw, 480px)",
              height: "auto",
              display: "block",
              filter: "drop-shadow(0 12px 35px rgba(0, 162, 255, 0.28))",
            }}
          />
        </div>
      </div>
    </div>
  );
}
