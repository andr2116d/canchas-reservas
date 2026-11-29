"use client";

import Link from "next/link";
import { enlaceDeTelefono, telefonoLegible } from "@/compartido/club/utilidades/telefonos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { useListaDelPersonal } from "../../hooks/use-lista-del-personal";
import { consultarEmergencias } from "../../servicios/cancelaciones.api";
import type { ReservaAfectada } from "../../servicios/cancelaciones";
import type { PanelDelPersonal } from "../../utilidades/cancelacion-en-recepcion";
import { momentoDelLocal } from "../../utilidades/textos-de-la-reserva";

function Afectada({ reserva, panel }: { reserva: ReservaAfectada; panel: PanelDelPersonal }) {
  const cancelar = `${panel}/reservas/${encodeURIComponent(reserva.codigo)}/cancelacion?motivo=FALLA_DEL_LOCAL&desde=cancelaciones`;
  return (
    <article aria-label={`Reserva ${reserva.codigo}, ${reserva.cliente.nombre}`} className="flex flex-col gap-2 rounded-2xl border border-white/80 bg-papel/90 p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-bold text-tinta">{reserva.cliente.nombre}</p>
        {reserva.cliente.celular && <a href={enlaceDeTelefono(reserva.cliente.celular)} className="text-sm font-semibold text-botella underline-offset-4 hover:underline">{telefonoLegible(reserva.cliente.celular)}</a>}
      </div>
      <p className="text-sm text-grava">{`Reserva ${reserva.codigo} · ${reserva.cancha} · ${momentoDelLocal(reserva.inicio)}`}</p>
      <p className="rounded-lg bg-error-fondo px-3 py-2 text-sm text-error">{`Emergencia: ${reserva.bloqueo.motivo}`}</p>
      <Link href={cancelar} className={`${BOTON_SECUNDARIO} self-start`}>Cancelar por falla del local</Link>
    </article>
  );
}

/** Las reservas por jugar que una emergencia dejó sin cancha: se cancelan por falla del local con el 100 %. */
export function PorEmergencia({ panel }: { panel: PanelDelPersonal }) {
  const { valor, error } = useListaDelPersonal(consultarEmergencias);
  if (!valor && error) return <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm text-error">{error}</p>;
  if (!valor) return <CargaDeContenido texto="Buscando reservas afectadas…" />;
  if (valor.afectadas.length === 0) return <p className="text-grava">Ninguna reserva por jugar se cruza con un bloqueo de emergencia.</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {valor.afectadas.map((reserva) => <Afectada key={reserva.codigo} reserva={reserva} panel={panel} />)}
    </div>
  );
}
