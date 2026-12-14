"use client";

// Read-only passport photograph for the parent dashboard. Parents can see the
// photograph the school added for their child; only staff and admin can add
// or change it (PassportEditor). Fetches as the currently selected child.

import { useEffect, useState } from "react";
import { api } from "@/lib/firebase";

export default function PassportPhoto({ studentId, name }) {
  const [image, setImage] = useState(undefined); // undefined = still loading

  useEffect(() => {
    let alive = true;
    if (!studentId) {
      setImage(null);
      return undefined;
    }
    setImage(undefined);
    api(`/api/passports/${studentId}`, { method: "GET" })
      .then((d) => {
        if (alive) setImage(d.image || null);
      })
      .catch(() => {
        if (alive) setImage(null);
      });
    return () => {
      alive = false;
    };
  }, [studentId]);

  if (image === undefined) {
    return (
      <figure className="passport-photo passport-photo-empty">
        <span>Loading photograph…</span>
      </figure>
    );
  }

  if (!image) {
    return (
      <figure className="passport-photo passport-photo-empty">
        <span>No passport photograph added yet. The school office will add one.</span>
      </figure>
    );
  }

  return (
    <figure className="passport-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt={`Passport photograph of ${name || "your child"}`} />
      <figcaption className="muted">Passport photograph</figcaption>
    </figure>
  );
}
