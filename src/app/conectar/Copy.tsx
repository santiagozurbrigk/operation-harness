"use client";
import { useState } from "react";

/** Muestra un valor (opcionalmente oculto) con un botón para copiarlo. */
export function Copy({ value, secret = false, label = "Copiar", block = false }: { value: string; secret?: boolean; label?: string; block?: boolean }) {
  const [done, setDone] = useState(false);
  const [shown, setShown] = useState(!secret);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1800); } catch { setShown(true); }
  };
  const text = shown ? value : "•".repeat(Math.min(28, value.length));
  return (
    <div className={`copy ${block ? "block" : ""}`}>
      {block ? <pre>{text}</pre> : <code>{text}</code>}
      <span className="copybtns">
        {secret && <button type="button" onClick={() => setShown((s) => !s)}>{shown ? "Ocultar" : "Ver"}</button>}
        <button type="button" className={done ? "" : "primary"} onClick={copy} aria-live="polite">{done ? "Copiado ✓" : label}</button>
      </span>
    </div>
  );
}
