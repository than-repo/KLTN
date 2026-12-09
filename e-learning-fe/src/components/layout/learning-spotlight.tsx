"use client";

import Script from "next/script";
import { useEffect, useRef, useState, type ReactNode } from "react";
import "./cursor-spotlight.css";

declare global {
  interface Window {
    mountHomeSpotlight?: (
      stage: HTMLElement,
      options: { radius: number; grid: boolean },
      preferences: { reduced: () => boolean; coarse: () => boolean },
    ) => { destroy: () => void };
  }
}

export function LearningSpotlight({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [spotlightReady, setSpotlightReady] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("m-enter");
    return () => html.classList.remove("m-enter");
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!spotlightReady || !stage || !window.mountHomeSpotlight) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const phone = matchMedia("(max-width: 639px)");
    const coarse = matchMedia("(pointer: coarse)");
    const spotlight = window.mountHomeSpotlight(
      stage,
      { radius: 380, grid: false },
      {
        reduced: () => reduced.matches || phone.matches,
        coarse: () => coarse.matches,
      },
    );

    stage.dataset.momentMounted = "1";
    if (reduced.matches || phone.matches) {
      stage.dataset.momentStill = reduced.matches ? "reduced" : "phone";
    }

    return () => {
      spotlight.destroy();
      delete stage.dataset.momentMounted;
      delete stage.dataset.momentStill;
    };
  }, [spotlightReady]);

  return (
    <>
      <Script
        src="/home-spotlight.js"
        type="module"
        onReady={() => setSpotlightReady(true)}
      />
      <div
        className={className}
        data-moment="cursor-spotlight"
        data-visual
        ref={stageRef}
      >
        {children}
      </div>
    </>
  );
}
