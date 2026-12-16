"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";

export default function LandscapeScene({ locale }: { locale: Locale }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toggleRef = useRef<(() => void) | null>(null);
  const [paused, setPaused] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let isPaused = media.matches;
    let visible = true;
    let elapsed = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    let draw = (_seconds: number) => {};

    const buildScene = () => {
      const ctx = context;
      let seed = 21;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const dark = document.documentElement.classList.contains("dark");
      const ink = dark ? "#100f1c" : "#2e253d";
      const rect = (x: number, y: number, width: number, height: number, color: string | CanvasGradient) => {
        ctx.fillStyle = color;
        ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));
      };
      const disk = (x: number, y: number, radius: number, color: string) => {
        for (let i = -radius; i <= radius; i++) {
          const half = Math.round(Math.sqrt(radius * radius - i * i));
          rect(x - half, y + i, half * 2 + 1, 1, color);
        }
      };
      const sky = ctx.createLinearGradient(0, 0, 0, 105);
      const palette = dark
        ? ["#1b1921", "#484165", "#aa6481", "#ffae83"]
        : ["#faf9f5", "#faf2ea", "#f9d6bb", "#ffbd91"];
      palette.forEach((color, index) => sky.addColorStop(index / 3, color));
      rect(0, 0, 360, 144, sky);
      disk(212, 55, 34, dark ? "#ffe5bc" : "#f7683e");
      for (let i = 0; i < 29; i++) {
        const x = random() * 360;
        const y = 15 + random() * 56;
        for (let j = 0; j < 6; j++) rect(x + random() * 27, y + random() * 4, random() * 34 + 5, 1, dark ? "#ffdcc12c" : "#fffaf3a6");
      }
      const ridge = (points: [number, number][], color: string, roughness: number) => {
        let offset = 0;
        for (let i = 1; i < points.length; i++) {
          const [a, b] = points[i - 1];
          const [x, y] = points[i];
          for (let j = a; j < x; j++) {
            offset = offset * 0.84 + (random() - 0.5) * roughness;
            const top = Math.floor(b + (j - a) / (x - a) * (y - b) + offset);
            rect(j, top, 1, 108 - top, color);
          }
        }
      };
      ridge([[0, 80], [61, 68], [81, 73], [127, 48], [163, 75], [177, 70], [203, 85], [248, 64], [275, 75], [320, 44], [360, 62]], dark ? "#705579" : "#d7afae", 1.4);
      ridge([[0, 63], [62, 80], [104, 62], [151, 84], [169, 81], [199, 95], [223, 82], [250, 87], [293, 60], [311, 65], [360, 39]], dark ? "#55486b" : "#ae8b9e", 1.8);
      ridge([[0, 82], [54, 72], [121, 95], [141, 91], [181, 103], [238, 95], [269, 81], [284, 83], [333, 61], [360, 66]], dark ? "#403658" : "#816d8b", 1.5);
      const pine = (x: number, y: number, height: number, color: string) => {
        rect(x, y - height, Math.max(1, height / 24), height, color);
        for (let j = 2; j < height * 0.88; j++) {
          const width = (j * 0.19 + 1) * (random() * 0.42 + 0.58);
          rect(x - width, y - height + j, width * 2, 1, color);
          if (random() > 0.5) rect(x - width - 1, y - height + j + 1, width * 2 + 3, 1, color);
        }
      };
      for (let i = 0; i < 210; i++) {
        const x = Math.floor(random() * 360);
        const height = Math.max(0, Math.abs(x - 190) * 0.16 - 6);
        if (height > 0) pine(x, 108, height + random() * 7, dark ? "#39304c" : "#635476");
      }
      const lake = ctx.createLinearGradient(0, 107, 0, 144);
      lake.addColorStop(0, dark ? "#b6788e" : "#fbd5b9");
      lake.addColorStop(1, dark ? "#4a4268" : "#aea0b7");
      rect(0, 107, 360, 37, lake);
      for (let i = 0; i < 400; i++) {
        const x = random() * 360;
        const y = 107 + random() * 37;
        rect(x, y, random() * 18, 1, random() > 0.5 ? "#fff1ce54" : "#76568030");
      }
      for (let i = 0; i < 105; i++) rect(212 + (random() - 0.6) * 44, 107 + random() * 37, random() * 13, 1, "#fff0bfc4");
      for (let i = 0; i < 42; i++) pine(295 + random() * 70, 119, 10 + random() * 30, "#4c405e");
      for (let x = 0; x < 360; x++) {
        const y = x < 130
          ? 116 + x * 0.22
          : Math.min(145, 128 + (264 - x) * 0.36, 118 + (340 - x) * 0.18) + Math.sin(x * 0.18) * 1.5 + random() * 2;
        if (y < 144) rect(x, y, 1, 145 - y, ink);
      }
      for (const [x, height] of [[332, 98], [352, 122], [313, 62], [297, 41], [57, 42], [79, 24], [31, 55]]) {
        pine(x, x < 100 ? 133 : 124, height, ink);
      }
      const cat = ["#       #", "#      ##", "###   ###", "#########", "#########", "#########", " ####### ", "  #####  ", "  ###### ", " ####### ", " ########", " ########", "##########", "##########", "##########", " #########"];
      cat.forEach((line, y) => [...line].forEach((pixel, x) => {
        if (pixel === "#") rect(268 + x * 2, 96 + y * 2, 2, 2, ink);
      }));
      rect(272, 110, 11, 2, "#e56a42");
      rect(281, 112, 3, 4, "#e56a42");

      const background = document.createElement("canvas");
      background.width = 360;
      background.height = 144;
      background.getContext("2d")?.drawImage(ctx.canvas, 0, 0);
      const stars = Array.from({ length: 30 }, () => [75 + random() * 220, 4 + random() * 28, random() * 6]);
      const ripples = Array.from({ length: 65 }, () => [112 + random() * 135, 108 + random() * 21, random() * 6, 3 + random() * 9]);

      draw = (seconds: number) => {
        ctx.drawImage(background, 0, 0);
        if (dark) {
          for (const [x, y, phase] of stars) {
            ctx.globalAlpha = 0.5 + 0.35 * Math.sin(seconds * 1.4 + phase);
            rect(x, y, 1, 1, "#fff7dd");
          }
        }
        for (const [x, y, phase, length] of ripples) {
          const wave = Math.sin(seconds * 1.8 + phase);
          ctx.globalAlpha = 0.26 + 0.21 * wave;
          rect(x + 3 * Math.cos(seconds + phase), y, length * (1 + 0.35 * wave), 1, "#fff7dd");
        }
        ctx.globalAlpha = 1;
        for (const [start, height, phase] of [[135, 28, 0], [146, 34, 1], [158, 24, 2.5], [254, 43, 4]]) {
          const x = 45 + (start - 45 + seconds * 5) % 254;
          const y = height + 2 * Math.sin(seconds * 0.9 + phase);
          ctx.globalAlpha = Math.min(1, (x - 45) / 18, (299 - x) / 22);
          const wing = Math.cos(seconds * 5 + phase);
          for (let i = -3; i <= 3; i++) rect(x + i, y - Math.round(Math.abs(i) * wing * 0.75), 1, 1, ink);
        }
        ctx.globalAlpha = 1;
        for (let i = 0; i <= 25; i++) {
          const t = i / 25;
          const lift = Math.sin(seconds * 1.55 - t * 1.4);
          rect(270 - 17 * t, 123 + 3 * Math.sin(t * Math.PI) - t * t * (7 + 5 * lift), 3, 3, ink);
        }
        ctx.globalAlpha = 1;
      };
      draw(elapsed);
    };

    const syncMotion = () => {
      if (timer) clearInterval(timer);
      setPaused(isPaused);
      draw(elapsed);
      if (isPaused || document.hidden || !visible) return;
      let previous = performance.now();
      timer = setInterval(() => {
        const now = performance.now();
        elapsed += Math.min(now - previous, 200) / 1000;
        previous = now;
        draw(elapsed);
      }, 1000 / 12);
    };

    toggleRef.current = () => {
      isPaused = !isPaused;
      syncMotion();
    };
    const onMotionChange = (event: MediaQueryListEvent) => {
      isPaused = event.matches;
      syncMotion();
    };
    const onVisibility = () => syncMotion();
    const themeObserver = new MutationObserver(buildScene);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    });
    intersectionObserver.observe(canvas);
    media.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibility);
    buildScene();
    syncMotion();

    return () => {
      if (timer) clearInterval(timer);
      toggleRef.current = null;
      themeObserver.disconnect();
      intersectionObserver.disconnect();
      media.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const label = paused
    ? locale === "zh" ? "播放风景动效" : "Play landscape animation"
    : locale === "zh" ? "暂停风景动效" : "Pause landscape animation";

  return (
    <div className="cz-landscape">
      <canvas
        ref={canvasRef}
        width={360}
        height={144}
        role="img"
        aria-label={locale === "zh" ? "一只黑猫坐在松树下，望向远山和落日；鸟群飞过，湖面泛起波纹" : "A black cat beneath pine trees looks toward mountains and the setting sun, with birds and rippling water"}
      />
      <button type="button" className="cz-motion-toggle" onClick={() => toggleRef.current?.()} aria-label={label} title={label} aria-pressed={!paused}>
        <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
      </button>
    </div>
  );
}
