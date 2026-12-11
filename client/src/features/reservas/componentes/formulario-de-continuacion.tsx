"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { cobroParaEnviar, esquemaDeCobro, type DatosDeCobro } from "../esquemas/recepcion.schema";
import { useComprobanteDeRecepcion } from "../hooks/use-comprobante-de-recepcion";
import { confirmarContinuacion, type CotizacionDeContinuacion, type TurnoDeContinuacion } from "../servicios/continuacion.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";
import { CamposDelCobro } from "./campos-del-cobro";
import { ComprobanteDelPago } from "./pago/comprobante-del-pago";

function HorarioYPrecio({ turno }: { turno: CotizacionDeContinuacion }) {
  return (
    <>
      <h2 className="font-titular text-2xl font-black text-cancha">{turno.cancha}</h2>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-tiza px-4 py-3">
        <p className="font-semibold tabular-nums">{turno.desde} a {turno.hasta}</p>
        <p className="font-bold text-cancha">{enSoles(turno.precio)} <span className="text-sm font-normal">con IGV</span></p>
      </div>
    </>
  );
}

interface PropsDeContinuacion {
  codigo: string;
  turno: CotizacionDeContinuacion;
  alRegistrar: (turno: TurnoDeContinuacion) => void;
  alConsultar: () => void;
}

/** Permite cobrar el siguiente turno después de mostrar su horario y precio. */
export function FormularioDeContinuacion({ codigo, turno, alRegistrar, alConsultar }: PropsDeContinuacion) {
  const [error, setError] = useState<string>();
  const [cotizacionCambio, setCotizacionCambio] = useState(false);
  const { canchaId, inicio, fin, precio } = turno;
  const formulario = useForm<DatosDeCobro>({
    resolver: zodResolver(esquemaDeCobro(precio, precio)),
    defaultValues: { cobrar: true, monto: precio, metodo: "", numeroOperacion: "" },
  });
  const comprobante = useComprobanteDeRecepcion(turno.titularTieneDocumento, precio);
  const { isSubmitting } = formulario.formState;
  const enviar = formulario.handleSubmit(async (datos) => {
    setError(undefined);
    if (cotizacionCambio || !comprobante.validar()) return;
    const cobro = cobroParaEnviar(datos, comprobante.paraEnviar());
    if (!cobro) return;
    const respuesta = await confirmarContinuacion(codigo, { canchaId, inicio, fin, precio, cobro });
    if (respuesta.tipo === "aceptado") return alRegistrar(respuesta.cuerpo);
    if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length) {
      comprobante.aplicarErroresDelServer(respuesta.errores);
      return marcarErroresDelServer(formulario, respuesta.errores);
    }
    setCotizacionCambio(respuesta.tipo === "rechazado" && respuesta.estado === 409);
    setError(mensajeDeRecepcion(respuesta));
  });

  return (
    <section className={`${TARJETA} grid max-w-3xl gap-4`} aria-label="Siguiente turno">
      <HorarioYPrecio turno={turno} />
      <p className="text-sm text-grava">Al registrar el pago completo, la reserva {codigo} queda ampliada hasta las {turno.hasta}.</p>
      <FormProvider {...formulario}>
        <form noValidate className="grid gap-4" onSubmit={enviar}>
          <CamposDelCobro mostrarMonto={false} />
          <ComprobanteDelPago {...comprobante.campos} />
          <ErrorGeneral mensaje={error} />
          {cotizacionCambio ? (
            <button type="button" onClick={alConsultar} className={`${BOTON_SECUNDARIO} justify-self-start`}>Volver a consultar</button>
          ) : (
            <button type="submit" disabled={isSubmitting} className={`${BOTON_PRINCIPAL} justify-self-start`}>
              <TextoDeEnvio enviando={isSubmitting} texto="Registrar pago y continuar" textoAlEnviar="Registrando…" />
            </button>
          )}
        </form>
      </FormProvider>
    </section>
  );
}
