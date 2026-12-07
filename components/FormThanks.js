"use client";

import { useState } from "react";

// Submit a form to its own action URL via fetch, so the visitor never leaves
// the page (Formspree's free plan ignores _next on a plain HTML submit).
export function useFormspree() {
  const [state, setState] = useState("idle"); // idle | sending | success | error

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setState("sending");
    try {
      const res = await fetch(form.action, {
        method: form.method || "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error();
      form.reset();
      setState("success");
    } catch {
      setState("error");
    }
  }

  return { state, onSubmit };
}
