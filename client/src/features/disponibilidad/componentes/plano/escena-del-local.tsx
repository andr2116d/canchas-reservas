"use client";

import { type CSSProperties, type MouseEvent, useEffect, useMemo } from "react";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { useMotorDelPlano } from "../../hooks/use-motor-del-plano";
import type { TipoDelMapa } from "../../servicios/disponibilidad";
import { disponerCanchas, type EstadoEnElPlano } from "../../utilidades/plano-del-local";
import { CanchaDelPlano, type Detalles } from "./cancha-del-plano";

interface EscenaDelLocalProps {
  tipos: TipoDelMapa[];
  elegido: TipoDeCancha;
  estados: Map<number, EstadoEnElPlano>;
  noche: boolean;
  detalles: Detalles;
  desde?: string;
  /** Adónde lleva reservar cada cancha libre, por su id. */
  enlaces: Map<number, string>;
}

/** En un celular caben tres canchas por fila; en una pantalla ancha, seis. */
const columnasPara = (ancho: number) => (ancho < 640 ? 3 : 6);

/**
 * El local en 3D con Three.js: el lienzo dibuja, y encima van los nombres como enlaces de verdad
 * (teclado y lector de pantalla). Mientras carga, o si el equipo no puede con el 3D, va en 2D.
 */
export function EscenaDelLocal({ tipos, elegido, estados, noche, detalles, desde, enlaces }: EscenaDelLocalProps) {
  const { contenedor, lienzo, motor, modo, ancho, posiciones, refrescar } = useMotorDelPlano();
  const { canchas, enfoque } = useMemo(() => disponerCanchas(tipos, elegido, columnasPara(ancho)), [tipos, elegido, ancho]);
  const enEscena = useMemo(() => canchas.map((c) => ({ ...c, estado: estados.get(c.id) ?? "SIN_HORA" })), [canchas, estados]);
  const delElegido = enEscena.filter((c) => c.tipo === elegido);

  useEffect(() => {
    motor?.mostrar({ canchas: enEscena, enfoque, noche });
    refrescar();
  }, [motor, enEscena, enfoque, noche, refrescar]);

  // El dibujo responde al puntero como las etiquetas: una cancha libre se levanta y al tocarla se reserva.
  const libreEn = (evento: MouseEvent<HTMLCanvasElement>) => {
    const id = motor?.canchaEn(evento.nativeEvent.offsetX, evento.nativeEvent.offsetY);
    return id !== undefined && estados.get(id) === "DISPONIBLE" && enlaces.has(id) ? id : undefined;
  };
  const etiqueta = `Canchas de ${NOMBRE_DEL_TIPO[elegido].toLowerCase()}${desde ? ` a las ${desde}` : ""}`;
  const enlaceDe = (id: number) => contenedor.current?.querySelector<HTMLAnchorElement>(`a[data-cancha="${id}"]`);

  return (
    <div ref={contenedor} data-modo={modo} className="escena-del-local">
      <canvas
        ref={lienzo}
        aria-hidden="true"
        className="escena-del-local__lienzo"
        onPointerMove={(e) => { const id = libreEn(e); motor?.resaltar(id); e.currentTarget.style.cursor = id === undefined ? "" : "pointer"; }}
        onPointerLeave={() => motor?.resaltar(undefined)}
        onClick={(e) => { const id = libreEn(e); if (id !== undefined) enlaceDe(id)?.click(); }}
      />
      {/* Mientras llega el 3D, el plano 2D: las canchas y sus enlaces están desde el principio. */}
      <ul aria-label={etiqueta} className={modo === "3d" ? "etiquetas-del-plano" : "plano-en-dos-dimensiones"}>
        {delElegido.map((cancha) => {
          const punto = posiciones.get(cancha.id);
          const lugar: CSSProperties | undefined = modo === "3d" && punto ? { left: `${punto.x}px`, top: `${punto.y}px` } : undefined;
          if (modo === "3d" && !punto) return null;
          return (
            <li key={cancha.id} style={lugar}>
              <CanchaDelPlano cancha={cancha} estado={cancha.estado} detalles={detalles} desde={desde} enlace={enlaces.get(cancha.id)} className="cancha-del-plano" alSenalar={(id) => motor?.resaltar(id)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
