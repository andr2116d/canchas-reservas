"use client";

import Link from "next/link";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { useMisReservas } from "../hooks/use-mis-reservas";
import type { MisReservas } from "../servicios/reservas";
import { loMismoDeSiempre } from "../utilidades/lo-mismo-de-siempre";
import { CreditoDisponible } from "./credito-disponible";
import { ProximoPartido } from "./proximo-partido";
import { TarjetaDeMiReserva } from "./tarjeta-de-mi-reserva";

const MIS_RESERVAS = "/inicio/mis-reservas";

function SinPartido() {
  return (
    <section aria-label="Sin partidos por jugar" className="flex flex-col items-start gap-3 rounded-3xl border border-white/80 bg-papel p-7 shadow-sm">
      <p className="font-titular text-4xl leading-none font-black text-cancha">No tienes partidos por jugar.</p>
      <p className="text-grava">Elige el día y la hora; te sugerimos una cancha libre.</p>
      <Link href={RUTA_DE_RESERVAR} className={BOTON_PRINCIPAL}>Reservar un turno</Link>
    </section>
  );
}

/** El último partido jugado, para repetirlo en un toque. */
function LoMismoDeSiempre({ reservas }: { reservas: MisReservas }) {
  const repetir = loMismoDeSiempre(reservas.historial.reservas, reservas.ahora);
  if (!repetir) return null;
  return (
    <section aria-labelledby="lo-mismo" className="flex flex-col gap-3 rounded-3xl bg-[#e3ebdd] p-6">
      <h2 id="lo-mismo" className="font-titular text-3xl leading-none font-black text-cancha">¿Lo mismo de siempre?</h2>
      <p>Tu último partido fue en la <strong>{repetir.cancha}</strong>, un {repetir.dia} a las <strong>{repetir.desde}</strong>.</p>
      <Link href={repetir.direccion} className={BOTON_PRINCIPAL}>Reservar el próximo {repetir.dia} a las {repetir.desde}</Link>
    </section>
  );
}

function Contenido({ reservas }: { reservas: MisReservas }) {
  const [proxima, ...otras] = reservas.proximas;
  const recientes = reservas.historial.reservas.slice(0, 3);
  return (
    <div className="mi-previa">
      <div className="flex min-w-0 flex-col gap-3">
        {proxima ? <ProximoPartido reserva={proxima} ahora={reservas.ahora} /> : <SinPartido />}
        {otras.length > 0 && (
          <Link href={MIS_RESERVAS} className="w-fit font-bold text-botella underline underline-offset-4">
            Y {otras.length === 1 ? "1 partido más" : `${otras.length} partidos más`} por jugar
          </Link>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <CreditoDisponible />
        <LoMismoDeSiempre reservas={reservas} />
      </div>
      {recientes.length > 0 && (
        <section aria-labelledby="ya-jugaste" className="mi-previa__historial flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="ya-jugaste" className="font-titular text-3xl font-black text-cancha">Lo último</h2>
            <Link href={MIS_RESERVAS} className="font-bold text-botella underline underline-offset-4">Ver todas mis reservas</Link>
          </div>
          <ul className="lista-de-mis-reservas">
            {recientes.map((reserva) => <li key={reserva.codigo}><TarjetaDeMiReserva reserva={reserva} porJugar={false} /></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * La previa del jugador: su próximo partido en grande con lo que tiene que hacer, su crédito,
 * repetir el último partido y lo último que jugó. Se actualiza sola cuando cambian sus reservas.
 */
export function MiPrevia() {
  const { misReservas, error } = useMisReservas(1);
  if (!misReservas) return error ? <p role="alert" className="font-semibold text-error">{error}</p> : <CargaDeContenido texto="Cargando tu previa…" />;
  return <Contenido reservas={misReservas} />;
}
