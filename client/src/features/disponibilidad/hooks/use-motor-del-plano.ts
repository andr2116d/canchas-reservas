"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { MotorDelPlano } from "../componentes/plano/motor-del-plano";

export type ModoDelPlano = "cargando" | "3d" | "2d";

/** Three.js se baja recién cuando el plano se acerca a la pantalla: la portada no lo paga al abrir. */
function alAcercarse(elemento: Element, cargar: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    cargar();
    return () => undefined;
  }
  const observador = new IntersectionObserver((entradas) => {
    if (!entradas.some((e) => e.isIntersecting)) return;
    observador.disconnect();
    cargar();
  }, { rootMargin: "400px" });
  observador.observe(elemento);
  return () => observador.disconnect();
}

const sinMovimiento = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Crea el motor cuando el plano se acerca; si el equipo no puede con el 3D, el modo pasa a 2D. */
function useCargaDelMotor(contenedor: RefObject<HTMLDivElement | null>, lienzo: RefObject<HTMLCanvasElement | null>) {
  const [motor, setMotor] = useState<MotorDelPlano>();
  const [modo, setModo] = useState<ModoDelPlano>("cargando");
  useEffect(() => {
    const elemento = contenedor.current;
    if (!elemento) return;
    let creado: MotorDelPlano | null | undefined;
    let vigente = true;
    const dejarDeMirar = alAcercarse(elemento, async () => {
      const { crearMotor } = await import("../componentes/plano/motor-del-plano");
      if (!vigente || !lienzo.current) return;
      creado = crearMotor(lienzo.current, sinMovimiento());
      if (creado) setMotor(creado);
      setModo(creado ? "3d" : "2d");
    });
    return () => {
      vigente = false;
      dejarDeMirar();
      creado?.destruir();
    };
  }, [contenedor, lienzo]);
  return { motor, modo };
}

/**
 * El motor 3D del plano sobre su lienzo, su ancho y dónde cae cada cancha. Mientras carga, o si el
 * equipo no puede dibujarlo bien, el modo no es 3D y la página muestra el plano 2D.
 */
export function useMotorDelPlano() {
  const contenedor = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const { motor, modo } = useCargaDelMotor(contenedor, lienzo);
  const [ancho, setAncho] = useState(0);
  const [posiciones, setPosiciones] = useState<Map<number, { x: number; y: number }>>(new Map());
  const refrescar = useCallback(() => motor && setPosiciones(motor.posiciones()), [motor]);

  useEffect(() => {
    const elemento = contenedor.current;
    if (!elemento) return;
    const medir = () => {
      const { width, height } = elemento.getBoundingClientRect();
      setAncho(width);
      motor?.medir(width, height);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [motor]);

  useEffect(() => {
    const dibujo = lienzo.current;
    if (!motor || !dibujo) return;
    dibujo.addEventListener("plano:movido", refrescar);
    return () => dibujo.removeEventListener("plano:movido", refrescar);
  }, [motor, refrescar]);

  return { contenedor, lienzo, motor, modo, ancho, posiciones, refrescar };
}
