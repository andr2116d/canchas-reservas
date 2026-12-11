"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { formasDelResto } from "@/compartido/reservas/eleccion-de-devolucion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { useComprobanteDeRecepcion } from "../hooks/use-comprobante-de-recepcion";
import { validarCodigoDeBilletera } from "../esquemas/recepcion.schema";
import {
  confirmarRecorte,
  preverRecorte,
  type PedidoDeRecorte,
  type PrevisionDeRecorte,
  type ResultadoDelRecorte,
} from "../servicios/recorte.api";
import type { ComprobanteDelPedido } from "../utilidades/comprobante-del-plan";
import { AccionDelRecorte, type EstadoDeAccionDeRecorte } from "./accion-del-recorte";
import { ComprobantesEnRecepcion } from "./comprobantes-en-recepcion";
import { SelectorDeRecorte } from "./selector-de-recorte";

function estadoInicialDe(prevision?: PrevisionDeRecorte): EstadoDeAccionDeRecorte {
  return {
    forma: prevision?.formas[0],
    restoEn: prevision ? formasDelResto(prevision)[0] : undefined,
    entregarAhora: false,
    metodoEntrega: "EFECTIVO",
    operacionEntrega: "",
    cobrarAhora: false,
    montoCobro: prevision ? (prevision.aCobrarAhora !== "0.00" ? prevision.aCobrarAhora : prevision.saldoRestante) : "",
    metodoCobro: "EFECTIVO",
    operacionCobro: "",
  };
}

function armarPedido(
  prevision: PrevisionDeRecorte,
  estado: EstadoDeAccionDeRecorte,
  comprobanteCobro?: ComprobanteDelPedido,
): PedidoDeRecorte {
  const pedido: PedidoDeRecorte = {
    cantidad: prevision.cantidad,
    totalADevolver: prevision.aDevolver,
    retenido: prevision.retenido,
  };
  if (prevision.aDevolver !== "0.00") {
    pedido.forma = estado.forma;
    if (estado.forma === "A_SUS_MEDIOS" && estado.restoEn) pedido.restoEn = estado.restoEn;
    const tocaDinero = estado.forma === "DINERO" || (estado.forma === "A_SUS_MEDIOS" && estado.restoEn === "DINERO");
    if (tocaDinero && estado.entregarAhora) {
      pedido.entregaEnElActo = {
        metodo: estado.metodoEntrega,
        ...(estado.metodoEntrega !== "EFECTIVO" && { numeroOperacion: estado.operacionEntrega.trim() }),
      };
    }
  } else if (prevision.aCobrarAhora !== "0.00" || estado.cobrarAhora) {
    const monto = (estado.montoCobro || prevision.aCobrarAhora || prevision.saldoRestante).trim();
    pedido.cobro = {
      monto,
      metodo: estado.metodoCobro,
      ...(estado.metodoCobro !== "EFECTIVO" && {
        numeroOperacion: estado.operacionCobro.trim(),
        ...(estado.evidenciaCobroId ? { evidenciaId: estado.evidenciaCobroId } : {}),
      }),
      ...(comprobanteCobro ?? {}),
    };
  }
  return pedido;
}

function ConfirmacionFinal({ resultado, rutaDeVuelta }: { resultado: ResultadoDelRecorte; rutaDeVuelta: string }) {
  const pendientePorDevolver = resultado.devolucionEnDinero !== "0.00" && !resultado.entregadoEnElActo;
  const hayMovimiento = resultado.cobradoEnElActo !== "0.00" || resultado.entregadoEnElActo;
  return (
    <div className="grid gap-4">
      <section className={`${TARJETA} grid gap-3`}>
        <h2 className="text-xl font-bold text-cancha">Turnos quitados</h2>
        <p role="status">
          Reserva {resultado.codigo} · Nuevo horario hasta las {resultado.finNuevo} · Precio nuevo {enSoles(resultado.precioNuevo)}.
        </p>
        {resultado.retenido !== "0.00" && <p className="text-sm text-grava">Retenido según la regla: {enSoles(resultado.retenido)}.</p>}
        {resultado.cobradoEnElActo !== "0.00" && <p className="text-sm font-semibold text-tinta">Cobrado en el acto: {enSoles(resultado.cobradoEnElActo)}.</p>}
        {resultado.entregadoEnElActo && <p className="text-sm font-semibold text-cancha">Devolución entregada en el acto: {enSoles(resultado.devolucionEnDinero)}.</p>}
        {pendientePorDevolver && <p className="text-sm font-semibold text-amber-900">Quedó pendiente por devolver en recepción: {enSoles(resultado.devolucionEnDinero)}.</p>}
        {resultado.devolucionEnCredito !== "0.00" && <p className="text-sm font-semibold text-cancha">Crédito habilitado al instante: {enSoles(resultado.devolucionEnCredito)}.</p>}
        {resultado.devolucionAlCredito !== "0.00" && <p className="text-sm font-semibold text-cancha">Volvió a su crédito lo pagado con crédito: {enSoles(resultado.devolucionAlCredito)}.</p>}
        {resultado.devolucionPorLaPasarela !== "0.00" && <p className="text-sm text-tinta">Devolución al medio en línea programada: {enSoles(resultado.devolucionPorLaPasarela)}.</p>}
        <div className="flex flex-wrap gap-2 pt-2">
          <Link href={rutaDeVuelta} className={BOTON_PRINCIPAL}>Volver a la agenda</Link>
          {pendientePorDevolver && <Link href="/recepcion/cancelaciones" className={BOTON_SECUNDARIO}>Ir a Por devolver</Link>}
        </div>
      </section>
      {hayMovimiento && <ComprobantesEnRecepcion codigo={resultado.codigo} />}
    </div>
  );
}

function useRecorteDeTurnos(codigo: string) {
  const [cantidad, fijarCantidad] = useState(1);
  const [prevision, fijarPrevision] = useState<PrevisionDeRecorte>();
  const [accion, fijarAccion] = useState<EstadoDeAccionDeRecorte>(() => estadoInicialDe());
  const [cargando, fijarCargando] = useState(true);
  const [error, fijarError] = useState("");

  useEffect(() => {
    const solicitud = new AbortController();
    void preverRecorte(codigo, cantidad, solicitud.signal).then((resp) => {
      if (solicitud.signal.aborted) return;
      fijarCargando(false);
      if (resp.tipo === "prevista") {
        fijarPrevision(resp.prevision);
        fijarAccion(estadoInicialDe(resp.prevision));
      } else fijarError(resp.mensaje);
    });
    return () => solicitud.abort();
  }, [codigo, cantidad]);

  function elegirCantidad(nueva: number) {
    if (nueva === cantidad) return;
    fijarCargando(true);
    fijarError("");
    fijarCantidad(nueva);
  }

  return { prevision, fijarPrevision, accion, fijarAccion, cargando, error, fijarError, elegirCantidad };
}

function montoDelCobro(prevision: PrevisionDeRecorte, accion: EstadoDeAccionDeRecorte) {
  if (prevision.aDevolver !== "0.00") return undefined;
  if (prevision.aCobrarAhora === "0.00" && !accion.cobrarAhora) return undefined;
  return accion.montoCobro || prevision.aCobrarAhora;
}

function errorDeBilletera(accion: EstadoDeAccionDeRecorte) {
  if (accion.metodoCobro === "EFECTIVO") return undefined;
  return validarCodigoDeBilletera(accion.metodoCobro, accion.operacionCobro)
    ?? (accion.evidenciaCobroId ? undefined : "Sube la foto del comprobante de pago.");
}

function useGuardarRecorte(codigo: string, recorte: ReturnType<typeof useRecorteDeTurnos>) {
  const { prevision, accion, fijarPrevision, fijarAccion, fijarError } = recorte;
  const [enviando, fijarEnviando] = useState(false);
  const [resultado, fijarResultado] = useState<ResultadoDelRecorte>();
  const monto = prevision && montoDelCobro(prevision, accion);
  const comp = useComprobanteDeRecepcion(prevision?.reserva.titular.tieneDocumento ?? true, monto ?? "0.00");

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!prevision || enviando || recorte.cargando) return;
    fijarError("");
    const errorCobro = monto && errorDeBilletera(accion);
    if (errorCobro) return fijarError(errorCobro);
    if (monto && !comp.validar()) return;
    fijarEnviando(true);
    try {
      const resp = await confirmarRecorte(codigo, armarPedido(prevision, accion, monto ? comp.paraEnviar() : undefined));
      if (resp.tipo === "recortada") fijarResultado(resp.resultado);
      else if (resp.tipo === "cambio") {
        fijarPrevision(resp.prevision);
        fijarAccion(estadoInicialDe(resp.prevision));
        fijarError(resp.mensaje);
      } else if (!resp.errores || !comp.aplicarErroresDelServer(resp.errores)) {
        fijarError(resp.errores ? Object.values(resp.errores)[0] ?? resp.mensaje : resp.mensaje);
      }
    } finally {
      fijarEnviando(false);
    }
  }
  return { enviando, resultado, enviar, comprobante: comp.campos };
}

/** Pantalla de recepción y administración para quitar los últimos turnos sin empezar de una reserva. */
export function QuitarTurnos({ codigo, rutaDeVuelta }: { codigo: string; rutaDeVuelta: string }) {
  const recorte = useRecorteDeTurnos(codigo);
  const { prevision, accion, fijarAccion, cargando, error, elegirCantidad } = recorte;
  const { resultado, enviando, enviar, comprobante } = useGuardarRecorte(codigo, recorte);

  if (resultado) return <ConfirmacionFinal resultado={resultado} rutaDeVuelta={rutaDeVuelta} />;
  if (!prevision) return error ? <p role="alert" className="text-error">{error}</p> : <CargaDeContenido texto="Calculando el recorte…" />;

  const { reserva } = prevision;
  return (
    <form onSubmit={enviar} className={`${TARJETA} grid gap-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-linea pb-3">
        <div>
          <h2 className="text-xl font-bold text-cancha">Reserva {reserva.codigo} · {reserva.cancha}</h2>
          <p className="text-sm text-grava">{reserva.cliente} · {reserva.fecha} · {reserva.desde} – {reserva.hasta}</p>
        </div>
        <span className="rounded-full bg-cancha/10 px-3 py-1 text-xs font-bold text-cancha">{reserva.estado === "EN_JUEGO" ? "En juego" : "Confirmada"}</span>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-error">{error}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <SelectorDeRecorte prevision={prevision} cargando={cargando || enviando} alElegirCantidad={elegirCantidad} />
        <div className="flex flex-col justify-between gap-4">
          <AccionDelRecorte comprobante={comprobante} prevision={prevision} estado={accion} alCambiar={(p) => fijarAccion((prev) => ({ ...prev, ...p }))} />
          <button type="submit" disabled={cargando || enviando} className={`${BOTON_PRINCIPAL} self-start`}>
            <TextoDeEnvio enviando={enviando} texto={prevision.cantidad === 1 ? "Confirmar y liberar 1 turno" : `Confirmar y liberar ${prevision.cantidad} turnos`} textoAlEnviar="Quitando turnos…" />
          </button>
        </div>
      </div>
    </form>
  );
}
