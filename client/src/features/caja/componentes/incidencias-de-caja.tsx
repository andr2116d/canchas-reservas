"use client";

import { useCallback, useEffect, useState } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import {
  listarIncidenciasDeCaja,
  reintentarComprobante,
  reintentarDevolucionEnLinea,
  type ComprobanteConProblema,
  type DevolucionFallida,
  type IncidenciasDeCajaRespuesta,
} from "../incidencias.api";
import { fechaHora } from "./resumen-de-caja";

const MEDIO: Record<string, string> = { TARJETA: "Tarjeta", YAPE: "Yape", BILLETERA: "QR" };
const MOTIVO: Record<string, string> = {
  VENCIMIENTO: "Vencimiento del plazo",
  CANCELACION: "Cancelación",
  RECORTE: "Recorte de turnos",
  AUSENCIA: "Ausencia",
};
const TIPO: Record<string, string> = {
  BOLETA: "Boleta",
  FACTURA: "Factura",
  NOTA_DE_CREDITO: "Nota de crédito",
};

const enIntentos = (n: number) => `${n} ${n === 1 ? "intento" : "intentos"}`;

function FilaDeDevolucion({
  item,
  reintentando,
  alReintentar,
}: {
  item: DevolucionFallida;
  reintentando: boolean;
  alReintentar: () => void;
}) {
  return (
    <li className="grid gap-3 border-t border-linea py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0 break-words text-sm">
        <p className="font-bold text-tinta">
          Reserva {item.reserva} · {enSoles(item.monto)} · {MEDIO[item.medio] ?? item.medio}
        </p>
        <p className="text-grava">
          {item.titular} · {item.cancha} · {MOTIVO[item.motivo] ?? item.motivo} · {enIntentos(item.intentos)}
          {item.ultimoIntentoEn ? ` · Último: ${fechaHora.format(new Date(item.ultimoIntentoEn))}` : ""}
        </p>
        {item.mensaje && <p className="mt-1 text-error">{item.mensaje}</p>}
      </div>
      <button
        type="button"
        disabled={reintentando}
        onClick={alReintentar}
        aria-label={`Reintentar devolución de ${item.reserva}`}
        className={`${BOTON_SECUNDARIO} justify-self-start sm:justify-self-end`}
      >
        {reintentando ? "Reintentando…" : "Reintentar"}
      </button>
    </li>
  );
}

function FilaDeComprobante({
  item,
  reintentando,
  alReintentar,
}: {
  item: ComprobanteConProblema;
  reintentando: boolean;
  alReintentar: () => void;
}) {
  const detalle = [item.codigoDeRespuesta, item.mensajeDeRespuesta].filter(Boolean).join(" · ");
  const etiquetaEstado = item.estado === "RECHAZADO" ? "Rechazado por SUNAT" : "Sin respuesta de SUNAT";
  return (
    <li className="grid gap-3 border-t border-linea py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0 break-words text-sm">
        <p className="font-bold text-tinta">
          {TIPO[item.tipo] ?? item.tipo} {item.numero} · {enSoles(item.total)} · {etiquetaEstado}
        </p>
        <p className="text-grava">
          Reserva {item.reserva} · {item.titular} · {enIntentos(item.intentos)}
          {item.ultimoIntentoEn ? ` · Último: ${fechaHora.format(new Date(item.ultimoIntentoEn))}` : ""}
        </p>
        {detalle && <p className="mt-1 text-error">{detalle}</p>}
      </div>
      <button
        type="button"
        disabled={reintentando}
        onClick={alReintentar}
        aria-label={`Reintentar envío de ${item.numero}`}
        className={`${BOTON_SECUNDARIO} justify-self-start sm:justify-self-end`}
      >
        {reintentando ? "Reintentando…" : "Reintentar"}
      </button>
    </li>
  );
}

function textoDeComprobante(numero: string, estado: string, codigo: string | null, mensaje: string) {
  if (estado === "ACEPTADO") return `Comprobante ${numero} aceptado por SUNAT.`;
  if (estado === "RECHAZADO") return `SUNAT volvió a rechazar ${numero}${codigo ? ` (${codigo})` : ""}: ${mensaje}`;
  return `Comprobante ${numero} en cola para reenvío.`;
}

function useReintentosDeCaja(recargar: () => void) {
  const [ocupado, fijarOcupado] = useState<string | null>(null);
  const [aviso, fijarAviso] = useState("");
  const [errorDeAccion, fijarErrorDeAccion] = useState("");

  async function ejecutar(clave: string, accion: () => Promise<string | null>) {
    fijarAviso("");
    fijarErrorDeAccion("");
    fijarOcupado(clave);
    const texto = await accion();
    fijarOcupado(null);
    if (texto === null) return;
    fijarAviso(texto);
    recargar();
  }

  const reintentarDevolucion = (item: DevolucionFallida) =>
    ejecutar(`devolucion-${item.id}`, async () => {
      const resultado = await reintentarDevolucionEnLinea(item.id);
      if (resultado.tipo !== "aceptado") {
        fijarErrorDeAccion(resultado.mensaje);
        return null;
      }
      return resultado.cuerpo.estado === "DEVUELTA"
        ? "Devolución en línea completada."
        : `Reintento enviado: sigue pendiente${resultado.cuerpo.mensaje ? ` (${resultado.cuerpo.mensaje})` : ""}.`;
    });

  const reintentarUnComprobante = (item: ComprobanteConProblema) =>
    ejecutar(`comprobante-${item.id}`, async () => {
      const resultado = await reintentarComprobante(item.id);
      if (resultado.tipo !== "aceptado") {
        fijarErrorDeAccion(resultado.mensaje);
        return null;
      }
      const { estado, codigo, mensaje } = resultado.cuerpo;
      return textoDeComprobante(item.numero, estado, codigo, mensaje);
    });

  return { ocupado, aviso, errorDeAccion, reintentarDevolucion, reintentarUnComprobante };
}

function ListasDeIncidencias({
  datos,
  ocupado,
  alReintentarDevolucion,
  alReintentarComprobante,
}: {
  datos: IncidenciasDeCajaRespuesta;
  ocupado: string | null;
  alReintentarDevolucion: (item: DevolucionFallida) => void;
  alReintentarComprobante: (item: ComprobanteConProblema) => void;
}) {
  if (datos.total === 0) {
    return <section className={TARJETA}><p className="text-sm text-grava">No hay devoluciones fallidas ni comprobantes rechazados por SUNAT.</p></section>;
  }
  return (
    <>
      {datos.devolucionesFallidas.length > 0 && (
        <section className={`${TARJETA} grid gap-3`} aria-label="Devoluciones en línea fallidas">
          <h2 className="text-xl font-bold">Devoluciones en línea fallidas</h2>
          <ul>
            {datos.devolucionesFallidas.map((item) => (
              <FilaDeDevolucion key={item.id} item={item} reintentando={ocupado === `devolucion-${item.id}`} alReintentar={() => alReintentarDevolucion(item)} />
            ))}
          </ul>
        </section>
      )}
      {datos.comprobantesRechazados.length > 0 && (
        <section className={`${TARJETA} grid gap-3`} aria-label="Comprobantes rechazados por SUNAT">
          <h2 className="text-xl font-bold">Comprobantes rechazados por SUNAT</h2>
          <ul>
            {datos.comprobantesRechazados.map((item) => (
              <FilaDeComprobante key={item.id} item={item} reintentando={ocupado === `comprobante-${item.id}`} alReintentar={() => alReintentarComprobante(item)} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Lista devoluciones en línea fallidas y comprobantes rechazados por SUNAT con reintento manual. */
export function IncidenciasDeCaja({ alCambiarTotal }: { alCambiarTotal?: (total: number) => void }) {
  const consultar = useCallback((senal: AbortSignal) => listarIncidenciasDeCaja(senal), []);
  const { respuesta, recargar } = useConsulta(consultar);
  const datos = respuesta?.tipo === "aceptado" ? respuesta.cuerpo : undefined;
  const { ocupado, aviso, errorDeAccion, reintentarDevolucion, reintentarUnComprobante } = useReintentosDeCaja(recargar);

  useEffect(() => {
    if (datos && alCambiarTotal) alCambiarTotal(datos.total);
  }, [datos, alCambiarTotal]);

  return (
    <div className="space-y-6">
      {aviso && <p role="status" className="text-sm font-semibold text-botella">{aviso}</p>}
      {errorDeAccion && <ErrorGeneral mensaje={errorDeAccion} />}
      {!respuesta && <CargaDeContenido texto="Cargando pagos y comprobantes con problemas…" />}
      {respuesta && respuesta.tipo !== "aceptado" && (
        <div role="alert" className="space-y-3 text-error">
          <p>{respuesta.mensaje}</p>
          <button type="button" className={BOTON_SECUNDARIO} onClick={recargar}>Reintentar</button>
        </div>
      )}
      {datos && (
        <ListasDeIncidencias
          datos={datos}
          ocupado={ocupado}
          alReintentarDevolucion={reintentarDevolucion}
          alReintentarComprobante={reintentarUnComprobante}
        />
      )}
    </div>
  );
}
