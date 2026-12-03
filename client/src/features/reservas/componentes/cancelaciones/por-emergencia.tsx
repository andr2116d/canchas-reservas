"use client";

import Link from "next/link";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { useListaDelPersonal } from "../../hooks/use-lista-del-personal";
import { consultarEmergencias } from "../../servicios/cancelaciones.api";
import type { ReservaAfectada } from "../../servicios/cancelaciones";
import type { PanelDelPersonal } from "../../utilidades/cancelacion-en-recepcion";
import { momentoDelLocal } from "../../utilidades/textos-de-la-reserva";
import { avisoEnLugarDeLaLista, TarjetaDelCliente } from "./tarjeta-del-cliente";

function Afectada({ reserva, panel }: { reserva: ReservaAfectada; panel: PanelDelPersonal }) {
  const cancelar = `${panel}/reservas/${encodeURIComponent(reserva.codigo)}/cancelacion?motivo=FALLA_DEL_LOCAL&desde=cancelaciones`;
  const reubicar = `/recepcion/reservas/${encodeURIComponent(reserva.codigo)}/reubicacion?desde=cancelaciones`;
  return (
    <TarjetaDelCliente codigo={reserva.codigo} cliente={reserva.cliente}>
      <p className="text-sm text-grava">{`Reserva ${reserva.codigo} · ${reserva.cancha} · ${momentoDelLocal(reserva.inicio)}`}</p>
      <p className="rounded-lg bg-error-fondo px-3 py-2 text-sm text-error">{`Emergencia: ${reserva.bloqueo.motivo}`}</p>
      <div className="flex flex-wrap gap-2">
        {panel === "/recepcion" && <Link href={reubicar} className={`${BOTON_SECUNDARIO} self-start`}>Reubicar</Link>}
        <Link href={cancelar} className={`${BOTON_SECUNDARIO} self-start`}>Cancelar por falla del local</Link>
      </div>
    </TarjetaDelCliente>
  );
}

/** Las reservas por jugar que una emergencia dejó sin cancha: recepción las pasa a otra cancha o se cancelan por falla del local con el 100 %. */
export function PorEmergencia({ panel }: { panel: PanelDelPersonal }) {
  const { valor, error } = useListaDelPersonal(consultarEmergencias);
  const aviso = avisoEnLugarDeLaLista(valor?.afectadas, error, { carga: "Buscando reservas afectadas…", vacia: "Ninguna reserva por jugar se cruza con un bloqueo de emergencia." });
  if (aviso || !valor) return aviso;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {valor.afectadas.map((reserva) => <Afectada key={reserva.codigo} reserva={reserva} panel={panel} />)}
    </div>
  );
}
