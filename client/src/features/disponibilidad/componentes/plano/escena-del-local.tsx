"use client";

import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useMemo } from "react";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { useMotorDelPlano } from "../../hooks/use-motor-del-plano";
import type { TipoDelMapa } from "../../servicios/disponibilidad";
import { disponerCanchas, type EstadoEnElPlano, type Momento } from "../../utilidades/plano-del-local";
import { CanchaDelPlano, type Detalles } from "./cancha-del-plano";
import type { CanchaEnLaEscena } from "./piezas-del-plano";

interface EscenaDelLocalProps {
  tipos: TipoDelMapa[];
  elegido: TipoDeCancha;
  estados: Map<number, EstadoEnElPlano>;
  momento: Momento;
  detalles: Detalles;
  desde?: string;
  /** Adónde lleva reservar cada cancha libre, por su id. */
  enlaces: Map<number, string>;
  /** La cancha que se ofrece y su precio: va levantada en la escena y con el precio en su nombre. */
  elegida?: { id: number; precio: string };
  /** Lo que va sobre la escena, arriba (título y tamaño) y abajo (leyenda, hora y tarjeta). */
  arriba: ReactNode;
  abajo: ReactNode;
}

type NombresDelPlanoProps = Pick<EscenaDelLocalProps, "elegido" | "detalles" | "desde" | "enlaces" | "elegida"> & {
  canchas: CanchaEnLaEscena[];
  posiciones: Map<number, { x: number; y: number }>;
  enTresDimensiones: boolean;
  alSenalar: (id: number | undefined) => void;
};

/** Las canchas del tamaño elegido con su nombre: sobre la escena en 3D, o como fichas del plano 2D. */
function NombresDelPlano({ canchas, elegido, detalles, desde, enlaces, elegida, posiciones, enTresDimensiones, alSenalar }: NombresDelPlanoProps) {
  return (
    <ul aria-label={`Canchas de ${NOMBRE_DEL_TIPO[elegido].toLowerCase()}${desde ? ` a las ${desde}` : ""}`} className={enTresDimensiones ? "nombres-del-plano" : "plano-en-dos-dimensiones"}>
      {canchas.map((cancha) => {
        const punto = posiciones.get(cancha.id);
        if (enTresDimensiones && !punto) return null;
        const lugar: CSSProperties | undefined = enTresDimensiones && punto ? { left: `${punto.x}px`, top: `${punto.y}px` } : undefined;
        return (
          <li key={cancha.id} style={lugar}>
            <CanchaDelPlano cancha={cancha} estado={cancha.estado} detalles={detalles} desde={desde} enlace={enlaces.get(cancha.id)} precioDeLaElegida={elegida?.id === cancha.id ? elegida.precio : undefined} alSenalar={alSenalar} />
          </li>
        );
      })}
    </ul>
  );
}

/** El cielo detrás de la maqueta: una capa por momento, que se funden al cambiar la hora. */
function Cielo() {
  return (
    <div aria-hidden="true" className="maqueta__cielo">
      <span data-momento="DIA" />
      <span data-momento="ATARDECER" />
      <span data-momento="NOCHE" />
    </div>
  );
}

/**
 * La maqueta del local con Three.js: el lienzo dibuja y encima van los nombres como enlaces de verdad
 * (teclado y lector de pantalla). Mientras carga, o si el equipo no puede con el 3D, va en 2D.
 */
export function EscenaDelLocal({ tipos, elegido, estados, momento, detalles, desde, enlaces, elegida, arriba, abajo }: EscenaDelLocalProps) {
  const { contenedor, lienzo, escenario, motor, modo, aspecto, posiciones, refrescar } = useMotorDelPlano();
  const { canchas, enfoque } = useMemo(() => disponerCanchas(tipos, elegido, aspecto), [tipos, elegido, aspecto]);
  const enEscena = useMemo(() => canchas.map((c) => ({ ...c, estado: estados.get(c.id) ?? "SIN_HORA" })), [canchas, estados]);
  const delElegido = enEscena.filter((c) => c.tipo === elegido);

  useEffect(() => {
    motor?.mostrar({ canchas: enEscena, enfoque, momento, elegida: elegida?.id });
    refrescar();
  }, [motor, enEscena, enfoque, momento, elegida?.id, refrescar]);

  // El dibujo responde al puntero como los nombres: una cancha libre se levanta y al tocarla se reserva.
  const libreEn = (evento: MouseEvent<HTMLCanvasElement>) => {
    const id = motor?.canchaEn(evento.nativeEvent.offsetX, evento.nativeEvent.offsetY);
    return id !== undefined && estados.get(id) === "DISPONIBLE" && enlaces.has(id) ? id : undefined;
  };
  const enlaceDe = (id: number) => contenedor.current?.querySelector<HTMLAnchorElement>(`a[data-cancha="${id}"]`);
  const lista = <NombresDelPlano canchas={delElegido} {...{ elegido, detalles, desde, enlaces, elegida, posiciones }} enTresDimensiones={modo === "3d"} alSenalar={(id) => motor?.resaltar(id)} />;

  return (
    <div ref={contenedor} data-modo={modo} data-momento={momento} className="maqueta">
      <Cielo />
      <canvas
        ref={lienzo}
        aria-hidden="true"
        className="maqueta__lienzo"
        onPointerMove={(e) => { const id = libreEn(e); motor?.resaltar(id); e.currentTarget.style.cursor = id === undefined ? "" : "pointer"; }}
        onPointerLeave={() => motor?.resaltar(undefined)}
        onClick={(e) => { const id = libreEn(e); if (id !== undefined) enlaceDe(id)?.click(); }}
      />
      {arriba}
      {/* La zona libre de controles donde cabe el tamaño elegido; sin 3D, ahí va el plano 2D desde el principio. */}
      <div ref={escenario} className="maqueta__escenario">{modo !== "3d" && lista}</div>
      {modo === "3d" && lista}
      {abajo}
    </div>
  );
}
