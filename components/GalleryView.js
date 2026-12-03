"use client";

// Album filter, photo grid and a full-screen viewer.
// Keyboard: ← → to move, Esc to close. Swipe on phones.

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Image from "next/image";

const ALL = "all";

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export default function GalleryView({ albums }) {
  const [active, setActive] = useState(ALL);
  const [open, setOpen] = useState(null); // index into `photos`

  // Open an album straight from a link: /gallery#sports-day-2026
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id && albums.some((a) => a.id === id)) setActive(id);
  }, [albums]);

  function choose(id) {
    setActive(id);
    setOpen(null);
    const url = id === ALL ? window.location.pathname : `#${encodeURIComponent(id)}`;
    window.history.replaceState(null, "", url);
  }

  const album = albums.find((a) => a.id === active) || null;
  const photos = useMemo(
    () =>
      album
        ? album.photos.map((p) => ({ ...p, album: album.title }))
        : albums.flatMap((a) => a.photos.map((p) => ({ ...p, album: a.title }))),
    [album, albums]
  );

  return (
    <>
      {albums.length > 1 && (
        <div className="gallery-filters" role="tablist" aria-label="Albums">
          <button
            type="button"
            role="tab"
            aria-selected={active === ALL}
            className="gallery-chip"
            onClick={() => choose(ALL)}
          >
            All photos <span>{albums.reduce((n, a) => n + a.photos.length, 0)}</span>
          </button>
          {albums.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={active === a.id}
              className="gallery-chip"
              onClick={() => choose(a.id)}
            >
              {a.title} <span>{a.photos.length}</span>
            </button>
          ))}
        </div>
      )}

      {album && (album.description || album.date) && (
        <header className="gallery-album-head">
          <h2>{album.title}</h2>
          {album.date && <p className="gallery-date">{formatDate(album.date)}</p>}
          {album.description && <p>{album.description}</p>}
        </header>
      )}

      <ul className="gallery-grid">
        {photos.map((p, i) => (
          <li key={p.src}>
            <button type="button" className="gallery-thumb" onClick={() => setOpen(i)}>
              <Image
                src={p.src}
                alt={p.caption || p.album}
                width={p.width}
                height={p.height}
                sizes="(max-width: 560px) 50vw, (max-width: 960px) 33vw, 25vw"
                loading={i < 8 ? "eager" : "lazy"}
              />
              {p.caption && <span className="gallery-caption">{p.caption}</span>}
            </button>
          </li>
        ))}
      </ul>

      {open !== null && photos[open] && (
        <Lightbox photos={photos} index={open} setIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Lightbox({ photos, index, setIndex, onClose }) {
  const photo = photos[index];
  const closeRef = useRef(null);
  const touch = useRef(null);

  const go = useCallback(
    (step) => setIndex((i) => (i + step + photos.length) % photos.length),
    [photos.length, setIndex]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, onClose]);

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption || photo.album}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <button ref={closeRef} type="button" className="lightbox-close" onClick={onClose} aria-label="Close">
        ×
      </button>

      {photos.length > 1 && (
        <button type="button" className="lightbox-nav lightbox-prev" onClick={() => go(-1)} aria-label="Previous photo">
          ‹
        </button>
      )}

      <figure className="lightbox-figure">
        <Image
          key={photo.src}
          src={photo.src}
          alt={photo.caption || photo.album}
          width={photo.width}
          height={photo.height}
          sizes="100vw"
          priority
        />
        <figcaption>
          {photo.caption && <strong>{photo.caption}</strong>}
          <span>
            {photo.album} · {index + 1} of {photos.length}
          </span>
        </figcaption>
      </figure>

      {photos.length > 1 && (
        <button type="button" className="lightbox-nav lightbox-next" onClick={() => go(1)} aria-label="Next photo">
          ›
        </button>
      )}
    </div>
  );
}
