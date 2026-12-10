"use client";

import Link from "next/link";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { conElTurno, RUTA_DE_CONFIRMACION } from "@/compartido/sesion/turno-elegido";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { CanchaDelMapa, EstadoDelTurno, MapaDelDia, TipoDelMapa } from "../../servicios/disponibilidad";
import { notaDelCobro, rangoDelTurno } from "../../utilidades/duracion-del-turno";
import { nombreCorto, numeroDelDia } from "../../utilidades/fechas-de-la-tira";
import { proximaHoraLibre } from "../../utilidades/plano-del-local";
import { canchasALaHora, type HoraDelTipo } from "../../utilidades/turnos-por-hora";
import { usePartido } from "../partido/contexto-del-partido";
import type { Detalles } from "./cancha-del-plano";
import { EnlaceQueAbreLaVentana } from "@/compartido/sesion/enlace-que-abre-la-ventana";

/** Cómo se llama cada estado en la tarjeta y por qué esa cancha no se reserva a esa hora. */
const POR_QUE_NO: Record<Exclude<EstadoDelTurno, "DISPONIBLE">, [string, string]> = {
  PENDIENTE: ["Por pagar", "La separaron y falta confirmar el pago. Si no se confirma, vuelve a quedar libre."],
  OCUPADO: ["Ocupada", "Ya está reservada a esta hora."],
  MANTENIMIENTO: ["En mantenimiento", "A esta hora está en mantenimiento y no se reserva."],
  SIN_LUZ: ["Sin luz", "No tiene luz para jugar de noche: se reserva solo de día."],
  YA_EMPEZO: ["Ya empezó", "Este turno ya empezó."],
};

/** Lo que dice la tarjeta cuando no hay una cancha para mostrar, o nada mientras llegan los turnos. */
function SinCanchaParaMostrar({ tipo, hora }: { tipo: TipoDelMapa; hora?: HoraDelTipo }) {
  const nombre = NOMBRE_DEL_TIPO[tipo.tipo];
  const texto =
    tipo.estado === "SIN_TARIFA" ? `${nombre} todavía no tiene precio: pronto se podrá reservar.`
    : !hora ? `Este día ya no quedan turnos de ${nombre.toLowerCase()} por jugar.`
    : `A las ${hora.desde} no quedan canchas de ${nombre.toLowerCase()} libres. Toca una para ver cuándo se libera.`;
  return <p className="tarjeta-de-la-cancha tarjeta-de-la-cancha--vacia">{texto}</p>;
}

/** El precio, el adelanto y el botón para reservar la cancha a esa hora. */
function ParaReservar({ mapa, tipo, hora, cancha, conSesionDeJugador }: {
  mapa: MapaDelDia;
  tipo: TipoDelMapa & { inicioDeLaNoche: string };
  hora: HoraDelTipo;
  cancha: CanchaDelMapa;
  conSesionDeJugador: boolean;
}) {
  const nota = notaDelCobro(hora, tipo.inicioDeLaNoche);
  const ruta = conSesionDeJugador ? RUTA_DE_CONFIRMACION : RUTA_DE_ACCESO;
  const href = conElTurno(ruta, { fecha: mapa.fecha, desde: hora.desde, canchaId: cancha.id });
  return (
    <>
      <div className="tarjeta-de-la-cancha__precio">
        <strong className="tabular-nums">{enSoles(hora.precio)}</strong>
        <span>{hora.adelanto ? `separas con ${enSoles(hora.adelanto)}` : "Adelanto por definir"}</span>
      </div>
      {nota && <p className="tarjeta-de-la-cancha__nota">{nota}</p>}
      {conSesionDeJugador ? (
        <Link href={href} className="tarjeta-de-la-cancha__reservar">
          Reservar {cancha.nombre}
        </Link>
      ) : (
        <EnlaceQueAbreLaVentana href={href} className="tarjeta-de-la-cancha__reservar">
          Reservar {cancha.nombre}
        </EnlaceQueAbreLaVentana>
      )}
    </>
  );
}

/** Por qué no se reserva a esa hora y, si vuelve a quedar libre ese día, el botón para ir a esa hora. */
function CuandoSeLibera({ estado, posicion, hora }: { estado: Exclude<EstadoDelTurno, "DISPONIBLE">; posicion: number; hora: HoraDelTipo }) {
  const { horas, elegirHora } = usePartido();
  const libre = proximaHoraLibre(horas, posicion, hora.desde);
  return (
    <>
      <p className="tarjeta-de-la-cancha__por-que">{POR_QUE_NO[estado][1]}</p>
      {libre ? (
        <button type="button" onClick={() => elegirHora(libre.desde)} className="tarjeta-de-la-cancha__ir">
          Ver a las {libre.desde}, cuando queda libre
        </button>
      ) : (
        <p className="tarjeta-de-la-cancha__nota">Este día no vuelve a quedar libre.</p>
      )}
    </>
  );
}

interface TarjetaDeLaCanchaProps {
  detalles: Detalles;
  canchaId?: number;
  conSesionDeJugador: boolean;
  /** Si es la que sugiere el panel porque no se tocó ninguna. */
  esSugerida: boolean;
}

/**
 * La cancha que se tocó en la maqueta, o la que sugiere el panel: cómo está a la hora que se ve. Si
 * está libre, su precio y el botón para reservarla; si no, por qué y cuándo se libera.
 */
export function TarjetaDeLaCancha({ detalles, canchaId, esSugerida, conSesionDeJugador }: TarjetaDeLaCanchaProps) {
  const { mapa, tipo, hora } = usePartido();
  if (!mapa || !tipo) return null;
  const aLaHora = tipo.estado === "CON_TURNOS" && hora ? canchasALaHora(tipo, hora.desde) : [];
  const posicion = aLaHora.findIndex((c) => c.cancha.id === canchaId);
  if (tipo.estado !== "CON_TURNOS" || !hora || posicion === -1) return <SinCanchaParaMostrar tipo={tipo} hora={hora} />;
  const { cancha, estado } = aLaHora[posicion];
  const dia = `${nombreCorto(mapa.fecha, mapa.hoy).toLowerCase()} ${numeroDelDia(mapa.fecha)}`;
  const techada = detalles[cancha.id]?.includes("TECHADA") ? ", techada" : "";
  return (
    <article key={`${cancha.id}-${hora.desde}`} aria-labelledby="cancha-de-la-tarjeta" data-estado={estado} className="tarjeta-de-la-cancha">
      {esSugerida && <p className="tarjeta-de-la-cancha__sugerida">Te sugerimos</p>}
      <div className="tarjeta-de-la-cancha__cabeza">
        <h3 id="cancha-de-la-tarjeta">{cancha.nombre}</h3>
        <span className="tarjeta-de-la-cancha__estado">{estado === "DISPONIBLE" ? "Libre" : POR_QUE_NO[estado][0]}</span>
      </div>
      <p className="tarjeta-de-la-cancha__turno">
        {NOMBRE_DEL_TIPO[tipo.tipo]} {cancha.tieneIluminacion ? "con luz" : "solo de día"}{techada}, {dia} {rangoDelTurno(hora)}.
      </p>
      {estado === "DISPONIBLE" ? (
        <ParaReservar mapa={mapa} tipo={tipo} hora={hora} cancha={cancha} conSesionDeJugador={conSesionDeJugador} />
      ) : (
        <CuandoSeLibera estado={estado} posicion={posicion} hora={hora} />
      )}
    </article>
  );
}
