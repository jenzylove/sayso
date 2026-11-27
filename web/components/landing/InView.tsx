"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Adds `is-in` once the element scrolls into view, so CSS can play an entrance.
 * Content is visible without JavaScript: the class only adds motion.
 */
export function InView({ children, className = "", as: Tag = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "section" | "li" | "ol" }) {
  const ref = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (setInView(true), io.disconnect())),
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Tag ref={ref as any} className={`${className} ${inView ? "is-in" : ""}`}>
      {children}
    </Tag>
  );
}
