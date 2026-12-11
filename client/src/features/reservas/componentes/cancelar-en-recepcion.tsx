"use client";

import Link from "next/link";
import { DesgloseDeCancelacion } from "@/compartido/reservas/desglose-de-cancelacion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { diaLargo } from "@/compartido/ui/textos-del-local";
import { useCancelarEnRecepcion } from "../hooks/use-cancelar-en-recepcion";
import { NOMBRE_DEL_MOTIVO } from "../utilidades/cancelacion-en-recepcion";
import type { MotivoDeCancelacion, PrevisionEnRecepcion } from "../servicios/cancelaciones";

const MOTIVOS: { valor: MotivoDeCancelacion; detalle: string }[] = [
  { valor: "A_PEDIDO_DEL_CLIENTE", detalle: "Se aplica la regla de cancelación de su reserva." },
  { valor: "FALLA_DEL_LOCAL", detalle: "Cancha dañada, corte de luz o emergencia: se devuelve el 100 %." },
];

/** De quién es la reserva, dónde y cuándo: así el personal confirma que es la correcta. */
function LaReserva({ reserva }: { reserva: PrevisionEnRecepcion["reserva"] }) {
  const datos = [["Cliente", reserva.cliente], ["Cancha", reserva.cancha], ["Turno", `${diaLargo(reserva.fecha)}, ${reserva.desde}–${reserva.hasta}`]];
  return (
    <section aria-label={`Reserva ${reserva.codigo}`} className="grid gap-2 rounded-xl bg-tiza p-4 sm:grid-cols-3">
      {datos.map(([texto, valor]) => (
        <p key={texto} className="flex flex-col">
          <span className="text-sm text-grava">{texto}</span>
          <span className="font-bold text-cancha first-letter:uppercase">{valor}</span>
        </p>
      ))}
    </section>
  );
}

function ElegirMotivo({ motivo, alElegir }: { motivo: MotivoDeCancelacion; alElegir: (motivo: MotivoDeCancelacion) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-bold text-tinta">Motivo</legend>
      {MOTIVOS.map(({ valor, detalle }) => (
        <label key={valor} className="flex cursor-pointer gap-3 rounded-xl border border-linea bg-papel px-4 py-3 has-checked:border-botella">
          <input type="radio" name="motivo" value={valor} checked={motivo === valor} onChange={() => alElegir(valor)} className="mt-1 accent-botella" />
          <span>
            <span className="block font-bold text-tinta">{NOMBRE_DEL_MOTIVO[valor]}</span>
            <span className="text-sm text-grava">{detalle}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function QueFallo({ valor, error, alCambiar }: { valor: string; error?: string; alCambiar: (texto: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="descripcion" className="text-sm font-bold text-tinta">Qué falló<span aria-hidden="true" className="text-error"> *</span></label>
      <textarea id="descripcion" value={valor} maxLength={300} rows={3} onChange={(evento) => alCambiar(evento.target.value)} aria-invalid={Boolean(error)} aria-describedby="descripcion-ayuda" className="w-full rounded-lg border border-linea bg-papel px-3.5 py-2.5 text-tinta aria-invalid:border-error" />
      <p id="descripcion-ayuda" className={`text-sm ${error ? "text-error" : "text-grava"}`}>{error ?? "De 10 a 300 caracteres. Queda en el historial."}</p>
    </div>
  );
}

function OpcionDeReubicar({ href }: { href: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-linea bg-tiza px-4 py-3 text-sm">
      <p className="text-tinta">¿Hay otra cancha libre? Puedes cambiar la reserva de cancha sin cancelarla.</p>
      <Link href={href} className={BOTON_SECUNDARIO}>Reubicar en otra cancha</Link>
    </div>
  );
}

/** Cancelar desde recepción o administración: el motivo, la reserva, opción de reubicar ante falla y la confirmación. */
export function CancelarEnRecepcion({ codigo, motivoInicial = "A_PEDIDO_DEL_CLIENTE", volverA, reubicarEn }: { codigo: string; motivoInicial?: MotivoDeCancelacion; volverA: string; reubicarEn?: string }) {
  const cancelacion = useCancelarEnRecepcion(codigo, motivoInicial, volverA);
  const { prevision, motivo, errores, error, enviando } = cancelacion;
  if (!prevision) return error ? <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm text-error">{error}</p> : <CargaDeContenido texto="Calculando lo que se devuelve…" />;
  const porFalla = motivo === "FALLA_DEL_LOCAL";
  return (
    <section aria-label="Cancelar la reserva" className={`${TARJETA} flex max-w-3xl flex-col gap-5`}>
      <LaReserva reserva={prevision.reserva} />
      <ElegirMotivo motivo={motivo} alElegir={cancelacion.elegirMotivo} />
      {porFalla && reubicarEn && <OpcionDeReubicar href={reubicarEn} />}
      {porFalla && <QueFallo valor={cancelacion.descripcion} error={errores.descripcion} alCambiar={cancelacion.setDescripcion} />}
      <DesgloseDeCancelacion prevision={prevision} eleccion={cancelacion.eleccion} alElegir={cancelacion.elegirForma} voz="personal" porFalla={porFalla} />
      <p role="alert" className="text-sm font-semibold text-error empty:hidden">{errores.forma ?? error}</p>
      <button type="button" onClick={() => void cancelacion.confirmar()} disabled={enviando} className={`${BOTON_PRINCIPAL} self-start`}>
        <TextoDeEnvio enviando={enviando} texto="Confirmar cancelación" textoAlEnviar="Cancelando…" />
      </button>
    </section>
  );
}
