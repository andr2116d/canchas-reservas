"use client";

import { useState } from "react";
import { BarraDePlazo, diasHabilesQueQuedan, nivelPorDiasRestantes } from "@/compartido/ui/barra-de-plazo";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { TarjetaFlotante } from "@/compartido/ui/tarjeta-flotante";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { useListaDelPersonal } from "../../hooks/use-lista-del-personal";
import { consultarPorDevolver } from "../../servicios/cancelaciones.api";
import type { CompensacionPendiente } from "../../servicios/cancelaciones";
import { NOMBRE_DEL_MOTIVO } from "../../utilidades/cancelacion-en-recepcion";
import { COMO_SE_PAGO, momentoDelLocal } from "../../utilidades/textos-de-la-reserva";
import { ComprobantesEnRecepcion } from "../comprobantes-en-recepcion";
import { HabilitarCredito } from "./habilitar-credito";
import { RegistrarDevolucion } from "./registrar-devolucion";
import { avisoEnLugarDeLaLista, TarjetaDelCliente } from "./tarjeta-del-cliente";

const DIAS_PARA_DEVOLVER = 15;

/** Cuánto queda de los 15 días hábiles que promete la política para devolver. */
function PlazoParaDevolver({ devolverHasta, diasHabilesRestantes: quedan }: Pick<CompensacionPendiente, "devolverHasta" | "diasHabilesRestantes">) {
  const [, mes, dia] = devolverHasta.split("-");
  const texto = quedan < 0
    ? `Venció el ${dia}/${mes}, hace ${-quedan} ${quedan === -1 ? "día hábil" : "días hábiles"}`
    : `${diasHabilesQueQuedan(quedan)} para devolver, hasta el ${dia}/${mes}`;
  return <BarraDePlazo texto={texto} nivel={nivelPorDiasRestantes(quedan)} usados={DIAS_PARA_DEVOLVER - quedan} total={DIAS_PARA_DEVOLVER} />;
}

function Compensacion({ compensacion, alAtender, alDevolver }: { compensacion: CompensacionPendiente; alAtender: () => void; alDevolver: (codigo: string) => void }) {
  const [abierta, setAbierta] = useState(false);
  const { codigo, cliente, forma } = compensacion;
  const enDinero = forma === "DINERO";
  const cerrar = () => setAbierta(false);
  const atendida = () => {
    cerrar();
    alAtender();
  };
  return (
    <TarjetaDelCliente codigo={codigo} cliente={cliente}>
      <p className="text-sm text-grava">
        {`Reserva ${codigo} · ${compensacion.cancha} · `}
        {`${momentoDelLocal(compensacion.inicio)} · ${
          compensacion.recorteId !== undefined
            ? "Turnos quitados"
            : compensacion.ausenciaId !== undefined
              ? "Excedente por ausencia"
              : NOMBRE_DEL_MOTIVO[compensacion.motivo]
        }`}
      </p>
      <p className="font-semibold text-tinta">
        {enDinero ? `Devolución en dinero · Falta entregar ${enSoles(compensacion.pendiente)} de ${enSoles(compensacion.importe)}` : `Crédito para otra reserva · ${enSoles(compensacion.importe)}`}
      </p>
      <PlazoParaDevolver devolverHasta={compensacion.devolverHasta} diasHabilesRestantes={compensacion.diasHabilesRestantes} />
      {enDinero && compensacion.metodoDelPago && <p className="text-sm text-grava">{`Pagó ${COMO_SE_PAGO[compensacion.metodoDelPago]}: se devuelve por el mismo medio cuando es posible.`}</p>}
      <button type="button" onClick={() => setAbierta(true)} className={`${BOTON_SECUNDARIO} self-start`}>{enDinero ? "Registrar devolución" : "Habilitar crédito"}</button>
      {enDinero ? (
        <RegistrarDevolucion key={compensacion.entregado} compensacion={compensacion} abierta={abierta} alCerrar={cerrar} alRegistrar={() => { alDevolver(codigo); atendida(); }} />
      ) : (
        <HabilitarCredito compensacion={compensacion} abierta={abierta} alCerrar={cerrar} alHabilitar={atendida} />
      )}
    </TarjetaDelCliente>
  );
}

type ConsultaPorDevolver = ReturnType<typeof useListaDelPersonal<{ porDevolver: CompensacionPendiente[] }>>;

function ComprobantesDeLaDevolucion({ codigo }: { codigo: string }) {
  const [abierta, abrir] = useState(false);
  return (
    <>
      <button className={`${BOTON_SECUNDARIO} mb-3`} type="button" onClick={() => abrir(true)}>
        Ver comprobantes de la devolución
      </button>
      {abierta && (
        <TarjetaFlotante titulo={`Comprobantes · ${codigo}`} abierta alCerrar={() => abrir(false)}>
          <ComprobantesEnRecepcion codigo={codigo} compacto />
        </TarjetaFlotante>
      )}
    </>
  );
}

/** Lo pendiente por devolver o acreditar, de la cancelación más antigua a la más reciente. */
export function ListaPorDevolver({ valor, error, recargar }: ConsultaPorDevolver) {
  const [ultimaDevolucion, fijarUltimaDevolucion] = useState<string>();
  const aviso = avisoEnLugarDeLaLista(valor?.porDevolver, error, { carga: "Cargando lo pendiente…", vacia: "No hay devoluciones ni créditos pendientes." });
  return (
    <>
      {ultimaDevolucion && <ComprobantesDeLaDevolucion key={ultimaDevolucion} codigo={ultimaDevolucion} />}
      {aviso || (
        <div className="grid gap-3 md:grid-cols-2">
          {valor?.porDevolver.map((compensacion) => (
            <Compensacion
              key={
                compensacion.recorteId !== undefined
                  ? `recorte-${compensacion.recorteId}`
                  : compensacion.ausenciaId !== undefined
                    ? `ausencia-${compensacion.ausenciaId}`
                    : compensacion.codigo
              }
              compensacion={compensacion}
              alAtender={recargar}
              alDevolver={fijarUltimaDevolucion}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** La lista de lo pendiente con su propia consulta. */
export const usePorDevolver = () => useListaDelPersonal(consultarPorDevolver);
