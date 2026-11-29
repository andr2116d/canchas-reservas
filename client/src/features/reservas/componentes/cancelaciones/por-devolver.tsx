"use client";

import { useState } from "react";
import { enlaceDeTelefono, telefonoLegible } from "@/compartido/club/utilidades/telefonos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { useListaDelPersonal } from "../../hooks/use-lista-del-personal";
import { consultarPorDevolver } from "../../servicios/cancelaciones.api";
import type { CompensacionPendiente } from "../../servicios/cancelaciones";
import { momentoDelLocal } from "../../utilidades/textos-de-la-reserva";
import { HabilitarCredito } from "./habilitar-credito";
import { RegistrarDevolucion } from "./registrar-devolucion";

const MOTIVO = { A_PEDIDO_DEL_CLIENTE: "A pedido del cliente", FALLA_DEL_LOCAL: "Falla del local" } as const;
const PAGO = { EFECTIVO: "Pagó en efectivo", YAPE: "Pagó con Yape", PLIN: "Pagó con Plin" } as const;

function Compensacion({ compensacion, alAtender }: { compensacion: CompensacionPendiente; alAtender: () => void }) {
  const [abierta, setAbierta] = useState(false);
  const { codigo, cliente, forma } = compensacion;
  const enDinero = forma === "DINERO";
  const cerrar = () => setAbierta(false);
  const atendida = () => {
    cerrar();
    alAtender();
  };
  return (
    <article aria-label={`Reserva ${codigo}, ${cliente.nombre}`} className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-papel/90 p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-bold text-tinta">{cliente.nombre}</p>
        {cliente.celular && <a href={enlaceDeTelefono(cliente.celular)} className="text-sm font-semibold text-botella underline-offset-4 hover:underline">{telefonoLegible(cliente.celular)}</a>}
      </div>
      <p className="text-sm text-grava">
        {`Reserva ${codigo} · ${compensacion.cancha} · `}
        {`${momentoDelLocal(compensacion.inicio)} · ${MOTIVO[compensacion.motivo]}`}
      </p>
      <p className="font-semibold text-tinta">
        {enDinero ? `Devolución en dinero · Falta entregar ${enSoles(compensacion.pendiente)} de ${enSoles(compensacion.importe)}` : `Crédito para otra reserva · ${enSoles(compensacion.importe)}`}
      </p>
      {enDinero && compensacion.metodoDelPago && <p className="text-sm text-grava">{PAGO[compensacion.metodoDelPago]}: se devuelve por el mismo medio cuando es posible.</p>}
      <button type="button" onClick={() => setAbierta(true)} className={`${BOTON_SECUNDARIO} self-start`}>{enDinero ? "Registrar devolución" : "Habilitar crédito"}</button>
      {enDinero ? (
        <RegistrarDevolucion key={compensacion.entregado} compensacion={compensacion} abierta={abierta} alCerrar={cerrar} alRegistrar={atendida} />
      ) : (
        <HabilitarCredito compensacion={compensacion} abierta={abierta} alCerrar={cerrar} alHabilitar={atendida} />
      )}
    </article>
  );
}

type ConsultaPorDevolver = ReturnType<typeof useListaDelPersonal<{ porDevolver: CompensacionPendiente[] }>>;

/** Lo pendiente por devolver o acreditar, de la cancelación más antigua a la más reciente. */
export function ListaPorDevolver({ valor, error, recargar }: ConsultaPorDevolver) {
  if (!valor && error) return <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm text-error">{error}</p>;
  if (!valor) return <CargaDeContenido texto="Cargando lo pendiente…" />;
  if (valor.porDevolver.length === 0) return <p className="text-grava">No hay devoluciones ni créditos pendientes.</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {valor.porDevolver.map((compensacion) => <Compensacion key={compensacion.codigo} compensacion={compensacion} alAtender={recargar} />)}
    </div>
  );
}

/** La lista de lo pendiente con su propia consulta. */
export const usePorDevolver = () => useListaDelPersonal(consultarPorDevolver);

export function PorDevolver() {
  return <ListaPorDevolver {...usePorDevolver()} />;
}
