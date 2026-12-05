"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

/**
 * Mide el contenido y da su alto como estilo del envoltorio: con una transición de `height`,
 * el panel se despliega hacia abajo en vez de saltar cuando su contenido crece o se achica.
 */
export function useAltoQueSeDespliega<T extends HTMLElement>() {
  const contenido = useRef<T>(null);
  const [alto, setAlto] = useState<number>();
  useEffect(() => {
    const elemento = contenido.current;
    if (!elemento || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(([entrada]) => setAlto(entrada.borderBoxSize[0]?.blockSize));
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  const estilo: CSSProperties | undefined = alto === undefined ? undefined : { height: alto };
  return { contenido, estilo };
}
