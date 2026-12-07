"use client";

// Autoplaying slideshow, with a "scroll through" view of every photo instead.
// Pauses when the pointer or keyboard focus is on it, and stays still for
// visitors who ask their device for reduced motion.

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";

const INTERVAL_MS = 5000;

export default function GallerySlideshow({ slides }) {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState("slideshow"); // slideshow | scroll
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  const go = useCallback((n) => setIndex((n + count) % count), [count]);

  useEffect(() => {
    if (mode !== "slideshow" || paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => clearInterval(timer);
  }, [mode, paused, count]);

  if (!count) return null;

  return (
    <div className="gallery-slideshow">
      <div className="gallery-toggle" role="group" aria-label="How to view the photos">
        <button
          type="button"
          className="gallery-chip"
          aria-selected={mode === "slideshow"}
          onClick={() => setMode("slideshow")}
        >
          Slideshow
        </button>
        <button
          type="button"
          className="gallery-chip"
          aria-selected={mode === "scroll"}
          onClick={() => setMode("scroll")}
        >
          Scroll through all
        </button>
      </div>

      {mode === "slideshow" ? (
        <div
          className="slideshow"
          role="region"
          aria-roledescription="carousel"
          aria-label="Photos from Premavic Schools"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div className="slideshow-stage">
            {slides.map((s, n) => (
              <figure
                key={s.src}
                className="slide"
                data-active={n === index}
                aria-hidden={n !== index}
                aria-roledescription="slide"
                aria-label={`${n + 1} of ${count}`}
              >
                <Image
                  src={s.src}
                  alt={s.alt}
                  fill
                  sizes="(max-width: 960px) 100vw, 960px"
                  priority={n === 0}
                  style={{ objectFit: "contain" }}
                />
              </figure>
            ))}

            {count > 1 && (
              <>
                <button type="button" className="slideshow-nav slideshow-prev" onClick={() => go(index - 1)} aria-label="Previous photo">
                  ‹
                </button>
                <button type="button" className="slideshow-nav slideshow-next" onClick={() => go(index + 1)} aria-label="Next photo">
                  ›
                </button>
              </>
            )}
          </div>

          {count > 1 && (
            <div className="slideshow-dots">
              {slides.map((s, n) => (
                <button
                  key={s.src}
                  type="button"
                  className="slideshow-dot"
                  aria-label={`Show photo ${n + 1}`}
                  aria-current={n === index}
                  onClick={() => go(n)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <ul className="scroll-strip" aria-label="All photos">
          {slides.map((s) => (
            <li key={s.src}>
              <Image src={s.src} alt={s.alt} fill sizes="(max-width: 560px) 80vw, 22rem" style={{ objectFit: "cover" }} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
