"use client";

import "altcha/altcha.css";
import { createElement, useEffect, useState } from "react";

const ALGORITMO = "PBKDF2/SHA-256";
type Altcha = { algorithms: Map<string, () => Worker> };

let carga: Promise<void> | undefined;

/** Carga el widget una sola vez, en español, con su worker servido desde el mismo sitio (CSP). */
function cargarAltcha(): Promise<void> {
  carga ??= (async () => {
    await import("altcha/external");
    await import("altcha/i18n/es-419");
    const { $altcha } = globalThis as unknown as { $altcha: Altcha };
    $altcha.algorithms.set(ALGORITMO, () => new Worker(new URL("./trabajador-pbkdf2.ts", import.meta.url), { type: "module" }));
  })();
  return carga;
}

/**
 * Verificación anti-bots de ALTCHA: el navegador resuelve un cálculo en segundo plano, sin
 * imágenes, cookies ni datos a terceros, y deja la solución en el campo oculto «altcha» del formulario.
 */
export function DesafioAntiBots() {
  const [listo, setListo] = useState(false);

  useEffect(() => {
    void cargarAltcha().then(() => setListo(true));
  }, []);

  if (!listo) return <p className="text-sm text-grava">Preparando la verificación…</p>;
  return createElement("altcha-widget", {
    challenge: "/api/libro-de-reclamaciones/desafio",
    auto: "onload",
    language: "es-419",
    hidelogo: true,
  });
}
