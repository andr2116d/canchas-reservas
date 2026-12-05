"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { MotorDelPlano, Zona } from "../componentes/plano/motor-del-plano";

type ModoDelPlano = "cargando" | "3d" | "2d";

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

// Mientras no se mide, una zona apaisada como la de una pantalla ancha.
const ASPECTO_INICIAL = 2.6;

/** La zona libre de controles, en píxeles desde la esquina del contenedor. */
function zonaDentro(contenedor: HTMLElement, escenario: HTMLElement): Zona {
  const fuera = contenedor.getBoundingClientRect();
  const dentro = escenario.getBoundingClientRect();
  return { x: dentro.left - fuera.left, y: dentro.top - fuera.top, ancho: dentro.width, alto: dentro.height };
}

/**
 * El motor 3D sobre su lienzo, la zona libre donde debe caber el tamaño elegido y dónde cae cada
 * cancha. Mientras carga, o si el equipo no puede dibujarlo bien, el modo no es 3D y va el plano 2D.
 */
export function useMotorDelPlano() {
  const contenedor = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const escenario = useRef<HTMLDivElement>(null);
  const { motor, modo } = useCargaDelMotor(contenedor, lienzo);
  const [aspecto, setAspecto] = useState(ASPECTO_INICIAL);
  const [posiciones, setPosiciones] = useState<Map<number, { x: number; y: number }>>(new Map());
  const refrescar = useCallback(() => motor && setPosiciones(motor.posiciones()), [motor]);

  useEffect(() => {
    const caja = contenedor.current;
    const zonaLibre = escenario.current;
    if (!caja || !zonaLibre) return;
    const medir = () => {
      const zona = zonaDentro(caja, zonaLibre);
      if (zona.alto > 0) setAspecto(Math.round((zona.ancho / zona.alto) * 10) / 10);
      motor?.medir(caja.clientWidth, caja.clientHeight, zona);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(caja);
    observador.observe(zonaLibre);
    return () => observador.disconnect();
  }, [motor]);

  useEffect(() => {
    const dibujo = lienzo.current;
    if (!motor || !dibujo) return;
    dibujo.addEventListener("plano:movido", refrescar);
    return () => dibujo.removeEventListener("plano:movido", refrescar);
  }, [motor, refrescar]);

  return { contenedor, lienzo, escenario, motor, modo, aspecto, posiciones, refrescar };
}
