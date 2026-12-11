"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { diaLargo } from "@/compartido/ui/textos-del-local";
import { type DatosDeBusqueda, esquemaDeBusqueda } from "../../esquemas/recepcion.schema";
import { buscarReservasDelCliente } from "../../servicios/cancelaciones.api";
import type { ClienteConReservas } from "../../servicios/cancelaciones";
import type { PanelDelPersonal } from "../../utilidades/cancelacion-en-recepcion";
import { tipoDeFicha } from "../../utilidades/ficha-del-cliente";
import { NOMBRE_PARA_EL_JUGADOR } from "../../utilidades/textos-de-mis-reservas";
import { CamposDeBusquedaDeCliente } from "../campos-de-busqueda-de-cliente";

function ReservasDelCliente({ encontrado, panel }: { encontrado: ClienteConReservas; panel: PanelDelPersonal }) {
  const { cliente, proximas } = encontrado;
  const ficha = tipoDeFicha(cliente.tieneCuenta);
  return (
    <section aria-label={`${cliente.nombre} · ${ficha}`} className="flex flex-col gap-2 rounded-2xl border border-white/80 bg-papel/90 p-4 shadow-sm">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-bold text-tinta">{`${cliente.nombre} · ${cliente.tipoDocumento} ${cliente.numeroDocumento}`}</span>
        <span className="text-xs text-grava">{ficha}</span>
      </p>
      {proximas.length === 0 ? (
        <p className="text-sm text-grava">No tiene reservas por jugar.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {proximas.map((reserva) => (
            <li key={reserva.codigo} className="flex flex-wrap items-center justify-between gap-2 border-t border-linea pt-2">
              <span className="text-sm">{`${reserva.codigo} · ${reserva.cancha.nombre} · ${diaLargo(reserva.fecha)}, ${reserva.desde}–${reserva.hasta} · ${NOMBRE_PARA_EL_JUGADOR[reserva.estado]}`}</span>
              <Link href={`${panel}/reservas/${encodeURIComponent(reserva.codigo)}/cancelacion?desde=cancelaciones`} className={BOTON_SECUNDARIO} aria-label={`Cancelar la reserva ${reserva.codigo}`}>Cancelar</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Buscar a un cliente por documento o celular para ver y cancelar sus reservas por jugar. */
export function BuscarReservasDelCliente({ panel }: { panel: PanelDelPersonal }) {
  const formulario = useForm<DatosDeBusqueda>({ resolver: zodResolver(esquemaDeBusqueda), defaultValues: { por: "documento", tipoDocumento: "DNI", numeroDocumento: "", celular: "" } });
  const [encontrados, setEncontrados] = useState<ClienteConReservas[]>();
  const [error, setError] = useState<string>();
  const { isSubmitting } = formulario.formState;
  const buscar = formulario.handleSubmit(async (datos) => {
    setError(undefined);
    const respuesta = await buscarReservasDelCliente(datos);
    if (respuesta.tipo === "aceptado") return setEncontrados(respuesta.cuerpo.clientes);
    if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length > 0) return marcarErroresDelServer(formulario, respuesta.errores);
    setError(respuesta.mensaje);
  });
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <FormProvider {...formulario}>
        <form noValidate onSubmit={buscar} className="flex flex-col gap-4 rounded-2xl border border-white/80 bg-papel/90 p-4 shadow-sm">
          <CamposDeBusquedaDeCliente deshabilitados={isSubmitting} />
          <ErrorGeneral mensaje={error} />
          <button type="submit" className={`${BOTON_PRINCIPAL} self-start`} disabled={isSubmitting}><TextoDeEnvio enviando={isSubmitting} texto="Buscar" textoAlEnviar="Buscando…" /></button>
        </form>
      </FormProvider>
      {encontrados?.length === 0 && <p role="status" className="text-grava">No se encontraron clientes.</p>}
      {encontrados?.map((encontrado) => <ReservasDelCliente key={`${encontrado.cliente.tipoDocumento}-${encontrado.cliente.numeroDocumento}-${tipoDeFicha(encontrado.cliente.tieneCuenta)}`} encontrado={encontrado} panel={panel} />)}
    </div>
  );
}
