"use client";

// The Head Teacher's signature: draw it with a mouse or finger, or upload an
// image of it. Saved as a small PNG (or JPEG) that prints on every result.

import { useRef, useState } from "react";

const W = 600;
const H = 200;
const LIMIT = 190_000; // characters; the server allows about 200 KB

export default function SignatureEditor({ current, busy, onSave, onRemove }) {
  const [mode, setMode] = useState("draw");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const canvas = useRef(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  function pos(e) {
    const r = canvas.current.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  }

  function start(e) {
    drawing.current = true;
    const ctx = canvas.current.getContext("2d");
    const [x, y] = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    canvas.current.setPointerCapture(e.pointerId);
  }

  function move(e) {
    if (!drawing.current) return;
    const ctx = canvas.current.getContext("2d");
    const [x, y] = pos(e);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#1e1e5a";
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasInk(true);
  }

  function end() {
    drawing.current = false;
  }

  function clear() {
    canvas.current.getContext("2d").clearRect(0, 0, W, H);
    setHasInk(false);
  }

  // Encode as PNG; fall back to JPEG if that is too large to store.
  function encode(c) {
    const png = c.toDataURL("image/png");
    if (png.length <= LIMIT) return png;
    return c.toDataURL("image/jpeg", 0.9);
  }

  function keepDrawing() {
    setError("");
    if (!hasInk) return setError("Draw the signature first.");
    const data = encode(canvas.current);
    if (data.length > LIMIT) return setError("That drawing is too large. Try a simpler signature.");
    setPreview(data);
  }

  async function onFile(e) {
    setError("");
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) return setError("Upload a PNG or JPEG image.");
    if (file.size > 5_000_000) return setError("That image is too large. Use one under 5 MB.");

    const url = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    const img = new Image();
    img.src = url;
    await img.decode();

    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    const scale = Math.min(W / img.width, H / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);

    const data = encode(c);
    if (data.length > LIMIT) return setError("That image is too large to store. Try a smaller image.");
    setPreview(data);
  }

  return (
    <div className="signature-editor">
      <p className="field-note">Current signature:</p>
      {current ? (
        <div className="signature-current">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current} alt="Current Head Teacher's signature" />
        </div>
      ) : (
        <p className="muted">No signature saved yet. Results will show a blank line until one is added.</p>
      )}

      <div className="gallery-toggle" role="group" aria-label="How to add the signature" style={{ margin: "1rem 0" }}>
        <button type="button" className="gallery-chip" aria-selected={mode === "draw"} onClick={() => setMode("draw")}>
          Draw it
        </button>
        <button type="button" className="gallery-chip" aria-selected={mode === "upload"} onClick={() => setMode("upload")}>
          Upload an image
        </button>
      </div>

      {mode === "draw" ? (
        <>
          <canvas
            ref={canvas}
            width={W}
            height={H}
            className="signature-canvas"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
            onPointerCancel={end}
            aria-label="Draw the signature here"
          />
          <div className="panel-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={clear}>Clear</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={keepDrawing}>Use this drawing</button>
          </div>
        </>
      ) : (
        <div className="field">
          <label htmlFor="signature-file">Image of the signature (PNG or JPEG)</label>
          <input id="signature-file" type="file" accept="image/png,image/jpeg" onChange={onFile} />
        </div>
      )}

      {preview && (
        <div className="signature-current" style={{ marginTop: "1rem" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="New signature, to be saved" />
          <div className="panel-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onSave(preview)}>
              {busy ? "Saving…" : "Save signature"}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>Discard</button>
          </div>
        </div>
      )}

      {error && <p className="form-status" data-state="error" role="alert">{error}</p>}

      {current && (
        <div className="panel-actions">
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onRemove}>
            Remove current signature
          </button>
        </div>
      )}
    </div>
  );
}
