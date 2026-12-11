"use client";

import type { ReactNode } from "react";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { useTurnoDeLaDireccion } from "@/compartido/sesion/use-turno-de-la-direccion";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import { useMapaDelDia } from "../hooks/use-mapa-del-dia";
import { bloqueDeLaCancha } from "../utilidades/turnos-seguidos";

function ResumenDelTurno({ elegido }: { elegido: TurnoElegido }) {
  const { mapa } = useMapaDelDia(elegido.fecha);
  if (!mapa) return <p className="text-tiza/80">Buscando tu turno…</p>;
  const encontrado = bloqueDeLaCancha(mapa, elegido);
  const varios = (elegido.turnos ?? 1) > 1;
  if (!encontrado) {
    return (
      <p role="status" className="rounded-2xl bg-[#fbf1dc] px-4 py-3 font-semibold text-[#7a4e00]">
        {varios ? "Alguno de esos turnos ya no está libre. Al entrar eliges otro." : "Ese turno ya no está libre. Al entrar eliges otro."}
      </p>
    );
  }
  const { tipo, cancha, desde, hasta, turnos, precio, adelanto } = encontrado;
  return (
    <section aria-labelledby="turno-que-te-espera" className="turno-que-te-espera flex flex-col gap-2">
      <h2 id="turno-que-te-espera" className="turno-que-te-espera__titulo text-sm font-bold text-capitan">Tu turno te espera</h2>
      <p className="turno-que-te-espera__cancha font-titular text-4xl leading-none font-black text-papel">{cancha.nombre}</p>
      <p className="turno-que-te-espera__hora font-titular text-5xl leading-none font-black text-capitan tabular-nums">{desde}–{hasta}</p>
      {turnos > 1 && <p className="text-sm font-bold text-capitan">{turnos} turnos seguidos</p>}
      <p className="turno-que-te-espera__fecha text-tiza first-letter:uppercase">{diaLargo(mapa.fecha)} · {NOMBRE_DEL_TIPO[tipo]}</p>
      <p className="turno-que-te-espera__precio border-t border-white/20 pt-3 font-semibold text-papel tabular-nums">
        {enSoles(precio)}{adelanto && ` · separas con ${enSoles(adelanto)}`}
      </p>
      <p className="turno-que-te-espera__continuacion text-sm text-tiza/75">Al entrar sigues con este turno, listo para separarlo.</p>
    </section>
  );
}

/**
 * Junto a ingresar o crear la cuenta, el turno que se eligió antes, en vivo: si se ocupa
 * mientras tanto, lo dice. Sin turno en la dirección muestra `sinTurno`.
 */
export function TurnoQueTeEspera({ sinTurno }: { sinTurno: ReactNode }) {
  const elegido = useTurnoDeLaDireccion();
  return elegido ? <ResumenDelTurno elegido={elegido} /> : sinTurno;
}
