"use client";

import { useEffect, useState } from "react";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { consultarContinuacion, type CotizacionDeContinuacion, type TurnoDeContinuacion } from "../servicios/continuacion.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";
import { ComprobantesEnRecepcion } from "./comprobantes-en-recepcion";
import { FormularioDeContinuacion } from "./formulario-de-continuacion";

/** Consulta el turno contiguo, registra el cobro y ofrece el comprobante. */
export function ContinuarTurno({ codigo }: { codigo: string }) {
  const [intento, setIntento] = useState(0);
  const [consulta, setConsulta] = useState<RespuestaDeLaApi<CotizacionDeContinuacion>>();
  const [guardado, setGuardado] = useState<TurnoDeContinuacion>();

  useEffect(() => {
    const solicitud = new AbortController();
    void consultarContinuacion(codigo, solicitud.signal).then((resultado) => {
      if (!solicitud.signal.aborted) setConsulta(resultado);
    });
    return () => solicitud.abort();
  }, [codigo, intento]);

  function volverAConsultar() {
    setConsulta(undefined);
    setIntento((anterior) => anterior + 1);
  }

  if (guardado) return (
    <div className="grid gap-4">
      <section className={TARJETA} role="status">
        <h2 className="font-titular text-2xl font-black text-cancha">Pago registrado</h2>
        <p>Reserva {codigo} ampliada hasta las {guardado.hasta}.</p>
      </section>
      <ComprobantesEnRecepcion codigo={codigo} />
    </div>
  );
  if (!consulta) return <CargaDeContenido texto="Consultando el siguiente turno…" />;
  if (consulta.tipo !== "aceptado") return (
    <section className={`${TARJETA} flex flex-col items-start gap-3`}>
      <ErrorGeneral mensaje={mensajeDeRecepcion(consulta)} />
      <button type="button" onClick={volverAConsultar} className={BOTON_SECUNDARIO}>Volver a consultar</button>
    </section>
  );
  return <FormularioDeContinuacion codigo={codigo} turno={consulta.cuerpo} alRegistrar={setGuardado} alConsultar={volverAConsultar} />;
}
