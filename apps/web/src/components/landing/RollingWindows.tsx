"use client";
// "The whole course, live": small windows ride a slow, tilted ring around the BackStack
// logo. Cards at the back shrink, dim and blur; the front ones are sharp and usable.
// It keeps turning under the pointer; tabbing into it with the keyboard stops it. With reduced motion it stands still.
// The numbers come from courseStats() (lib/courseStats.ts), counted when the site builds.
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { PICKABLE_TRACKS } from "@backstack/shared";
import type { CourseStats } from "@/lib/courseStats";
import { t } from "@/lib/i18n";
import { LogoMark } from "./HomeNav";
import { NumberCard, ProgressCard, StatusCard, StepsCard, ThemeCard, ToastCard } from "./OrbitCards";

const SPEED = 0.0002; // radians per millisecond: one turn takes about 31 seconds

export function RollingWindows({ stats }: { stats: CourseStats }) {
  const reduce = useReducedMotion();
  const ring = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false); // numbers roll up the first time the ring shows
  const held = useRef(false); // keyboard focus is on the ring

  const cards = [
    <NumberCard key="lang" label="Languages" value={stats.languages} start={seen} note={<span className="flex gap-1.5">{PICKABLE_TRACKS.map((track) => <Chip key={track}>{t("en", `track.${track}`)}</Chip>)}</span>} />,
    <NumberCard key="found" label="Foundations lessons" value={stats.foundationLessons} start={seen} note="No language needed yet" />,
    <StatusCard key="codes" running={inView && !reduce} />,
    <NumberCard key="lab" label="Lab challenges" value={stats.challenges} start={seen} note="Checked on your own computer" />,
    <ThemeCard key="theme" />,
    <NumberCard key="track" label="Track lessons" value={stats.trackLessons} start={seen} note="From your tools to password resets" />,
    <ToastCard key="toast" running={inView && !reduce} />,
    <NumberCard key="try" label="Try it exercises" value={stats.tryIt} start={seen} note="Right inside the lessons" />,
    <ProgressCard key="progress" start={seen} total={stats.foundationLessons} />,
    <StepsCard key="steps" />,
  ];

  useEffect(() => {
    const el = ring.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting);
      if (e.isIntersecting) setSeen(true);
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Place every card on the ellipse; turn it a little each frame while it is visible and not held.
  useEffect(() => {
    const el = ring.current;
    if (!el) return;
    const slots = [...el.querySelectorAll<HTMLElement>("[data-orbit]")];
    let angle = 0;
    let last = performance.now();
    let frame = 0;
    const place = () => {
      const w = el.clientWidth;
      const small = w < 760;
      const rx = Math.min(w * 0.42, 470);
      const ry = small ? 190 : 230;
      slots.forEach((slot, i) => {
        const a = angle + (i / slots.length) * Math.PI * 2;
        const depth = (Math.sin(a) + 1) / 2; // 0 = back, 1 = front
        const scale = (small ? 0.62 : 0.78) + depth * 0.3;
        slot.style.transform = `translate(-50%, -50%) translate(${Math.cos(a) * rx}px, ${Math.sin(a) * ry}px) rotateY(${-Math.cos(a) * 28}deg) rotateX(${8 - depth * 8}deg) scale(${scale})`;
        slot.style.zIndex = String(Math.round(depth * 100) - (Math.sin(a) < 0 ? 60 : 0) + 1);
        slot.style.opacity = String(0.35 + depth * 0.65);
        slot.style.filter = reduce ? "none" : `blur(${((1 - depth) * 3.2).toFixed(2)}px)`;
        // Back cards can't be clicked or tabbed to.
        const back = depth < 0.55;
        if (slot.inert !== back) slot.inert = back;
      });
    };
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      if (!held.current && !reduce && inView) angle += dt * SPEED;
      place();
      frame = requestAnimationFrame(tick);
    };
    place();
    if (!reduce && inView) frame = requestAnimationFrame(tick);
    const onResize = () => place();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [reduce, inView]);

  // Only keyboard focus stops the ring; a click on a card must not.
  const hold = (v: boolean) => (e: React.FocusEvent) => { held.current = v && e.target.matches(":focus-visible"); };

  return (
    <section aria-labelledby="live-h" className="overflow-hidden pt-28 text-center md:pt-32">
      <div className="mx-auto max-w-6xl px-5">
        <h2 id="live-h" className="text-[clamp(1.9rem,4vw,2.8rem)] font-semibold tracking-[-0.045em] text-fg">The whole course, live</h2>
        <p className="mx-auto mt-3 max-w-[50ch] leading-relaxed text-muted">
          Counted from the course itself, so these grow as new lessons and challenges land.        </p>
      </div>
      <div
        ref={ring}
        onFocus={hold(true)}
        onBlur={hold(false)}
        className="relative mx-auto mt-2.5 h-[520px] max-w-[1200px] [perspective:1400px] md:h-[640px]"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[20%] inset-y-[10%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--fg)_7%,transparent),transparent)]" />
        <div aria-hidden="true" className="absolute left-1/2 top-1/2 z-50 grid size-[120px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[32px] bg-fg shadow-[0_40px_90px_-30px_rgb(0_0_0/0.7)] md:size-[168px] md:rounded-[44px]">
          <LogoMark className="w-[50px] gap-[6px] md:w-[70px] md:gap-[9px] [&>i]:h-3 [&>i]:rounded-[3px] md:[&>i]:h-4 md:[&>i]:rounded-[4px] [&>i:not(:last-child)]:bg-bg" />
        </div>
        {cards.map((card, i) => (
          <div key={i} data-orbit className="absolute left-1/2 top-1/2 will-change-transform">
            {card}
          </div>
        ))}
      </div>
    </section>
  );
}

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">{children}</span>
);

