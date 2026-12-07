"use client";

import { useEffect, useState } from "react";

// Shown once a form has been sent: Formspree returns the visitor to the page
// with ?sent=1 in the address.
export default function FormThanks({ children }) {
  const [sent, setSent] = useState(false);

  useEffect(() => {
    setSent(new URLSearchParams(window.location.search).has("sent"));
  }, []);

  if (!sent) return null;
  return (
    <p className="form-status" data-state="success" role="status">
      {children}
    </p>
  );
}
