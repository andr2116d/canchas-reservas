"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { TarjetaFlotante } from "@/compartido/ui/tarjeta-flotante";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { cobroParaEnviar, type DatosDeCobro, esquemaDeCobro } from "../../esquemas/recepcion.schema";
import { registrarDevolucion } from "../../servicios/cancelaciones.api";
import type { CompensacionPendiente } from "../../servicios/cancelaciones";
import { CamposDelCobro } from "../campos-del-cobro";

interface RegistrarDevolucionProps {
  compensacion: CompensacionPendiente;
  abierta: boolean;
  alCerrar: () => void;
  alRegistrar: () => void;
}

/** Entregar dinero de una compensación: lo que falta, con el método con que pagó propuesto. */
export function RegistrarDevolucion({ compensacion, abierta, alCerrar, alRegistrar }: RegistrarDevolucionProps) {
  const avisar = useAvisar();
  const [error, setError] = useState<string>();
  const formulario = useForm<DatosDeCobro>({
    resolver: zodResolver(esquemaDeCobro("0.01", compensacion.pendiente, "Ingresa un importe mayor que cero.", "DEVOLUCION")),
    defaultValues: { cobrar: true, monto: compensacion.pendiente, metodo: compensacion.metodoDelPago ?? "", numeroOperacion: "" },
  });
  const { isSubmitting } = formulario.formState;
  const enviar = formulario.handleSubmit(async (datos) => {
    const entrega = cobroParaEnviar(datos);
    if (!entrega) return;
    setError(undefined);
    const respuesta = compensacion.recorteId !== undefined
      ? await registrarDevolucion(compensacion.codigo, entrega, compensacion.recorteId)
      : compensacion.ausenciaId !== undefined
        ? await registrarDevolucion(compensacion.codigo, entrega, { ausenciaId: compensacion.ausenciaId })
        : await registrarDevolucion(compensacion.codigo, entrega);
    if (respuesta.tipo === "aceptado") {
      avisar("Devolución registrada.");
      return alRegistrar();
    }
    if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length > 0) return marcarErroresDelServer(formulario, respuesta.errores);
    setError(respuesta.mensaje);
  });
  return (
    <TarjetaFlotante titulo={`Devolución de la reserva ${compensacion.codigo}`} abierta={abierta} alCerrar={alCerrar}>
      <FormProvider {...formulario}>
        <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
          <p className="text-sm text-grava">{`Falta entregar ${enSoles(compensacion.pendiente)} a ${compensacion.cliente.nombre}. Puede entregarse en partes.`}</p>
          <CamposDelCobro ayuda="Lo que entregas ahora." exacto={{ monto: compensacion.pendiente, sentido: "DEVOLUCION" }} />
          <ErrorGeneral mensaje={error} />
          <button type="submit" disabled={isSubmitting} className={`${BOTON_PRINCIPAL} self-start`}>
            <TextoDeEnvio enviando={isSubmitting} texto="Registrar devolución" textoAlEnviar="Registrando…" />
          </button>
        </form>
      </FormProvider>
    </TarjetaFlotante>
  );
}
