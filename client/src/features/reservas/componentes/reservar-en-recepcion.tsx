"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useWatch, FormProvider, useForm } from "react-hook-form";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import { cobroParaEnviar, esquemaDeCobro, type DatosDeCobro } from "../esquemas/recepcion.schema";
import { useComprobanteDeRecepcion } from "../hooks/use-comprobante-de-recepcion";
import { useResumenDeRecepcion } from "../hooks/use-reserva-en-recepcion";
import { mensajeDeRecepcion, reservarDesdeRecepcion, type ClienteDeRecepcion, type ReservaDeRecepcion, type ResumenDeRecepcion } from "../servicios/recepcion.api";
import { otrasCanchasDe } from "../servicios/reservas.api";
import type { OtraCanchaLibre } from "../servicios/reservas";
import { CamposDelCobro } from "./campos-del-cobro";
import { ComprobantesEnRecepcion } from "./comprobantes-en-recepcion";
import { DetalleDeTurnos } from "./detalle-de-turnos";
import { ElegirCliente, identidad } from "./elegir-cliente";
import { OtrasCanchasLibres } from "./otras-canchas-libres";
import { ComprobanteDelPago } from "./pago/comprobante-del-pago";
import { PlazosDeCancelacion } from "./plazos-de-cancelacion";

const RUTA_DE_RECEPCION = "/recepcion/disponibilidad/reservar";

function EncabezadoDelTurno({ resumen, cantidad }: { resumen: ResumenDeRecepcion; cantidad: number }) {
  return (
    <>
      <h2 id="cobro" className="font-titular text-3xl font-black text-cancha">Confirmar reserva</h2>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <p className="font-semibold text-tinta">{resumen.cancha.nombre} · {resumen.desde}–{resumen.hasta}</p>
        {cantidad > 1 && <span className="rounded-full bg-capitan/55 px-2.5 py-0.5 text-xs font-extrabold text-cancha">{cantidad} turnos seguidos</span>}
      </div>
      <p className="text-sm text-grava first-letter:uppercase">{diaLargo(resumen.fecha)}</p>
      {cantidad > 1 && (
        <div className="my-3 overflow-hidden rounded-xl border border-linea">
          <DetalleDeTurnos turnos={resumen.turnos} />
        </div>
      )}
      <dl className="my-4 grid gap-2 tabular-nums sm:grid-cols-2">
        <div><dt className="text-sm text-grava">Precio total con IGV</dt><dd className="font-bold">{enSoles(resumen.precio)}</dd></div>
        <div><dt className="text-sm text-grava">Adelanto mínimo ({resumen.porcentajeDeAdelanto} %)</dt><dd className="font-bold">{enSoles(resumen.adelanto)}</dd></div>
      </dl>
    </>
  );
}

function ConfirmarEnRecepcion({ turno, cliente, resumen, alReservar, actualizar }: { turno: TurnoElegido; cliente: ClienteDeRecepcion; resumen: ResumenDeRecepcion; alReservar: (reserva: ReservaDeRecepcion) => void; actualizar: () => void }) {
  const [error, setError] = useState<string>();
  const [otrasCanchas, setOtrasCanchas] = useState<OtraCanchaLibre[]>();
  const formulario = useForm<DatosDeCobro>({ resolver: zodResolver(esquemaDeCobro(resumen.adelanto, resumen.precio)), defaultValues: { cobrar: true, monto: resumen.adelanto, metodo: "", numeroOperacion: "" } });
  const montoActual = useWatch({ control: formulario.control, name: "monto" }) || resumen.adelanto;
  const titularTieneDocumento = Boolean(cliente.numeroDocumento);
  const comp = useComprobanteDeRecepcion(titularTieneDocumento, montoActual);
  const { isSubmitting } = formulario.formState;
  const enviar = formulario.handleSubmit(async (datos) => {
    setError(undefined);
    setOtrasCanchas(undefined);
    if (!comp.validar()) return;
    const respuesta = await reservarDesdeRecepcion(turno, cliente.id, resumen, cobroParaEnviar(datos, comp.paraEnviar()));
    if (respuesta.tipo === "aceptado") return alReservar(respuesta.cuerpo);
    if (respuesta.tipo === "rechazado" && respuesta.datos?.precio) {
      setError("Cambió el precio o el adelanto. Revisa los nuevos montos antes de confirmar.");
      actualizar();
      return;
    }
    if (respuesta.tipo === "rechazado") {
      setOtrasCanchas(otrasCanchasDe(respuesta.datos));
      const huboEnComprobante = comp.aplicarErroresDelServer(respuesta.errores);
      const camposDelCobro = new Set(["monto", "metodo", "numeroOperacion", "evidenciaId"]);
      const campos = Object.fromEntries(Object.entries(respuesta.errores).map(([campo, texto]) => [campo.replace(/^cobro\./, ""), texto]).filter(([campo]) => camposDelCobro.has(campo)));
      if (Object.keys(campos).length) return marcarErroresDelServer(formulario, campos);
      if (huboEnComprobante) return;
    }
    setError(mensajeDeRecepcion(respuesta));
  });

  const cantidad = resumen.turnos?.length ?? turno.turnos ?? 1;
  return (
    <>
      <section className={TARJETA} aria-labelledby="cobro">
        <EncabezadoDelTurno resumen={resumen} cantidad={cantidad} />
        <FormProvider {...formulario}>
          <form noValidate onSubmit={enviar} className="flex max-w-3xl flex-col gap-4">
            <CamposDelCobro ayuda="Cobra al menos el adelanto mínimo para confirmar la reserva." />
            <ComprobanteDelPago {...comp.campos} />
            <ErrorGeneral mensaje={error} />
            <OtrasCanchasLibres turno={turno} canchas={otrasCanchas} ruta={RUTA_DE_RECEPCION} />
            <button type="submit" className={`${BOTON_PRINCIPAL} self-start`} disabled={isSubmitting}><TextoDeEnvio enviando={isSubmitting} texto="Confirmar reserva" textoAlEnviar="Guardando…" /></button>
          </form>
        </FormProvider>
      </section>
      <PlazosDeCancelacion plazos={resumen.plazos} adelanto={resumen.adelanto} turnos={resumen.turnos} nota="Informa esta regla al cliente antes de confirmar. Si no se presenta, se retiene el adelanto y se devuelve lo pagado por encima." />
    </>
  );
}

function TurnoDelCliente({ turno, cliente, alReservar }: { turno: TurnoElegido; cliente: ClienteDeRecepcion; alReservar: (reserva: ReservaDeRecepcion) => void }) {
  const { resultado, volverAConsultar } = useResumenDeRecepcion(turno, cliente.id);
  if (!resultado) return <CargaDeContenido texto="Revisando el turno…" />;
  if (resultado.tipo !== "aceptado") {
    const otras = resultado.tipo === "rechazado" ? otrasCanchasDe(resultado.datos) : undefined;
    return (
      <div className={`${TARJETA} flex flex-col items-start gap-4`}>
        <ErrorGeneral mensaje={mensajeDeRecepcion(resultado)} />
        <OtrasCanchasLibres turno={turno} canchas={otras} ruta={RUTA_DE_RECEPCION} />
      </div>
    );
  }
  const { precio, adelanto } = resultado.cuerpo;
  return <ConfirmarEnRecepcion key={`${precio}-${adelanto}`} turno={turno} cliente={cliente} resumen={resultado.cuerpo} alReservar={alReservar} actualizar={volverAConsultar} />;
}

function ReservaRegistrada({ reserva, fecha }: { reserva: ReservaDeRecepcion; fecha: string }) {
  return (
    <div className="grid gap-4">
      <section className={`${TARJETA} flex flex-col items-start gap-3`}>
        <h2 className="font-titular text-3xl font-black text-cancha">Reserva confirmada</h2>
        <p>Código de la reserva <strong>{reserva.codigo}</strong></p>
        <Link href={`/recepcion?fecha=${fecha}`} className={BOTON_PRINCIPAL}>Ir a la agenda</Link>
      </section>
      <ComprobantesEnRecepcion codigo={reserva.codigo} />
    </div>
  );
}

export function ReservarEnRecepcion({ turno, dominioCorporativo }: { turno: TurnoElegido; dominioCorporativo: string }) {
  const [seleccion, setSeleccion] = useState<{ cliente: ClienteDeRecepcion; repetido?: boolean }>();
  const [reserva, setReserva] = useState<ReservaDeRecepcion>();
  if (reserva) return <ReservaRegistrada reserva={reserva} fecha={turno.fecha} />;
  if (!seleccion) return <ElegirCliente alElegir={(cliente, repetido) => setSeleccion({ cliente, repetido })} dominioCorporativo={dominioCorporativo} />;
  return (
    <div className="grid gap-4">
      <div className={`${TARJETA} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <p className="text-sm text-grava">{seleccion.cliente.tieneCuenta ? "Cuenta web" : "Cliente sin cuenta"}</p>
          <p className="font-semibold">{identidad(seleccion.cliente)}</p>
          {seleccion.repetido && <p role="status" className="text-sm text-grava">El documento ya estaba registrado. Se usará el registro existente.</p>}
        </div>
        <button type="button" className={BOTON_SECUNDARIO} onClick={() => setSeleccion(undefined)}>Cambiar cliente</button>
      </div>
      <TurnoDelCliente key={seleccion.cliente.id} turno={turno} cliente={seleccion.cliente} alReservar={setReserva} />
    </div>
  );
}
