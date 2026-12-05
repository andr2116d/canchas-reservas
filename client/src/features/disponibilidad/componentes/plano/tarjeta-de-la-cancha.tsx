"use client";

import Link from "next/link";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { notaDelCobro, rangoDelTurno } from "../../utilidades/duracion-del-turno";
import { nombreCorto, numeroDelDia } from "../../utilidades/fechas-de-la-tira";
import { usePartido } from "../partido/contexto-del-partido";
import type { Detalles } from "./cancha-del-plano";

/** Lo que dice la tarjeta cuando no hay una cancha para ofrecer, o nada mientras llegan los turnos. */
function SinCanchaParaOfrecer() {
  const { mapa, tipo, hora } = usePartido();
  if (!mapa || !tipo) return null;
  const nombre = NOMBRE_DEL_TIPO[tipo.tipo];
  const texto =
    tipo.estado === "SIN_TARIFA" ? `${nombre} todavía no tiene precio: pronto se podrá reservar.`
    : !hora ? `Este día ya no quedan turnos de ${nombre.toLowerCase()} por jugar.`
    : `A las ${hora.desde} no quedan canchas de ${nombre.toLowerCase()} libres. Mueve la hora para ver otras.`;
  return <p className="tarjeta-de-la-cancha tarjeta-de-la-cancha--vacia">{texto}</p>;
}

/**
 * La cancha que se ofrece a la hora que se ve, la misma que sugiere el panel de la foto: su precio, el
 * adelanto con que se separa y el botón para reservarla.
 */
export function TarjetaDeLaCancha({ detalles }: { detalles: Detalles }) {
  const { mapa, tipo, hora, elegida } = usePartido();
  if (!mapa || !tipo || tipo.estado !== "CON_TURNOS" || !hora || !elegida) return <SinCanchaParaOfrecer />;
  const dia = `${nombreCorto(mapa.fecha, mapa.hoy).toLowerCase()} ${numeroDelDia(mapa.fecha)}`;
  const techada = detalles[elegida.id]?.includes("TECHADA") ? ", techada" : "";
  const nota = notaDelCobro(hora, tipo.inicioDeLaNoche);
  return (
    <article key={`${elegida.id}-${hora.desde}`} aria-labelledby="cancha-que-se-ofrece" className="tarjeta-de-la-cancha">
      <div className="tarjeta-de-la-cancha__cabeza">
        <h3 id="cancha-que-se-ofrece">{elegida.nombre}</h3>
        <span className="tarjeta-de-la-cancha__estado">Libre</span>
      </div>
      <p className="tarjeta-de-la-cancha__turno">
        {NOMBRE_DEL_TIPO[tipo.tipo]} {elegida.tieneIluminacion ? "con luz" : "solo de día"}{techada}, {dia} {rangoDelTurno(hora)}.
      </p>
      <div className="tarjeta-de-la-cancha__precio">
        <strong className="tabular-nums">{enSoles(hora.precio)}</strong>
        <span>{hora.adelanto ? `separas con ${enSoles(hora.adelanto)}` : "Adelanto por definir"}</span>
      </div>
      {nota && <p className="tarjeta-de-la-cancha__nota">{nota}</p>}
      <Link href={direccionDeLaEleccion({ fecha: mapa.fecha, tipo: tipo.tipo, desde: hora.desde, canchaId: elegida.id })} className="tarjeta-de-la-cancha__reservar">
        Reservar {elegida.nombre}
      </Link>
    </article>
  );
}
