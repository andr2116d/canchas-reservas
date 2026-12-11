"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { CampoDeAreaDeTexto } from "@/compartido/formulario/campo-de-area-de-texto";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import { type DatosDeCorreccion, esquemaDeCorreccion, LARGO_DEL_MOTIVO } from "../esquemas/ausencia.schema";
import { useAusencia } from "../hooks/use-ausencia";
import { corregirAusencia, type DetalleDeLaAusencia, marcarAusencia } from "../servicios/ausencia.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";

type Resultado = { titulo: string; texto: string };

/** El turno que se marca o se corrige: así el personal confirma que es la reserva correcta. */
function DatosDelTurno({ detalle }: { detalle: DetalleDeLaAusencia }) {
  const tieneDevolucion = Number(detalle.porDevolver) > 0;
  const datos = [
    ["Cliente", detalle.cliente],
    ["Cancha", detalle.cancha],
    ["Turno", `${diaLargo(detalle.fecha)}, ${detalle.desde}–${detalle.hasta}`],
    ["Pagado", enSoles(detalle.pagado)],
    ["Adelanto retenido", enSoles(detalle.retenido)],
    ...(tieneDevolucion ? [["A devolver", enSoles(detalle.porDevolver)]] : []),
  ];
  return (
    <dl className="grid grid-cols-1 gap-2 rounded-xl bg-tiza p-4 sm:grid-cols-2">
      {datos.map(([texto, valor]) => (
        <div key={texto}>
          <dt className="text-sm text-grava">{texto}</dt>
          <dd className="font-bold text-cancha tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function ResultadoDeLaAusencia({ resultado }: { resultado: Resultado }) {
  return (
    <section className={`${TARJETA} flex flex-col items-start gap-3`}>
      <h2 className="font-titular text-3xl font-black text-cancha">{resultado.titulo}</h2>
      <p role="status">{resultado.texto}</p>
    </section>
  );
}

function MarcarAusente({ detalle, alTerminar }: { detalle: DetalleDeLaAusencia; alTerminar: (resultado: Resultado) => void }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string>();
  const marcar = async () => {
    setEnviando(true);
    setError(undefined);
    const respuesta = await marcarAusencia(detalle.codigo);
    setEnviando(false);
    if (respuesta.tipo !== "aceptado") return setError(mensajeDeRecepcion(respuesta));
    const hora = horaEnLima(respuesta.cuerpo.marcadaEn);
    alTerminar(respuesta.cuerpo.tipo === "marcada"
      ? { titulo: "Ausencia registrada", texto: `Reserva ${detalle.codigo} · Marcada a las ${hora}. Le avisamos al cliente.` }
      : { titulo: "La ausencia ya estaba registrada", texto: `Reserva ${detalle.codigo} · Marcada a las ${hora}.` });
  };
  const tieneDevolucion = Number(detalle.porDevolver) > 0;
  return (
    <>
      <p>
        {tieneDevolucion
          ? `El cliente no llegó dentro de la tolerancia. Se retiene el adelanto (${enSoles(detalle.retenido)}), se devuelve lo pagado por encima (${enSoles(detalle.porDevolver)}) y el saldo pendiente no se cobra.`
          : "El cliente no llegó dentro de la tolerancia. Se retiene el adelanto pagado y el saldo pendiente no se cobra."}
      </p>
      <ErrorGeneral mensaje={error} />
      <button type="button" className={`${BOTON_PRINCIPAL} self-start`} disabled={enviando} onClick={() => void marcar()}>
        <TextoDeEnvio enviando={enviando} texto="Marcar ausente" textoAlEnviar="Registrando…" />
      </button>
    </>
  );
}

function CorregirAusencia({ detalle, alTerminar }: { detalle: DetalleDeLaAusencia; alTerminar: (resultado: Resultado) => void }) {
  const [error, setError] = useState<string>();
  const formulario = useForm<DatosDeCorreccion>({ resolver: zodResolver(esquemaDeCorreccion), defaultValues: { motivo: "" } });
  const { isSubmitting } = formulario.formState;
  const enviar = formulario.handleSubmit(async ({ motivo }) => {
    setError(undefined);
    const respuesta = await corregirAusencia(detalle.codigo, motivo.trim());
    if (respuesta.tipo === "aceptado")
      return alTerminar({ titulo: "Ausencia corregida", texto: `Reserva ${detalle.codigo} · La reserva volvió a estar confirmada. Si el turno no terminó, recepción puede hacer el check-in.` });
    if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length) marcarErroresDelServer(formulario, respuesta.errores);
    else setError(mensajeDeRecepcion(respuesta));
  });
  return (
    <FormProvider {...formulario}>
      <form noValidate className="flex flex-col gap-4" onSubmit={enviar}>
        <CampoDeAreaDeTexto nombre="motivo" etiqueta="Motivo de la corrección" maximo={LARGO_DEL_MOTIVO.maximo} filas={3} ayuda={`Explica por qué la ausencia fue un error. De ${LARGO_DEL_MOTIVO.minimo} a ${LARGO_DEL_MOTIVO.maximo} caracteres.`} />
        <ErrorGeneral mensaje={error} />
        <button type="submit" className={`${BOTON_PRINCIPAL} self-start`} disabled={isSubmitting}>
          <TextoDeEnvio enviando={isSubmitting} texto="Corregir ausencia" textoAlEnviar="Corrigiendo…" />
        </button>
      </form>
    </FormProvider>
  );
}

function DetalleDeLaReserva({ detalle, alTerminar }: { detalle: DetalleDeLaAusencia; alTerminar: (resultado: Resultado) => void }) {
  return (
    <section aria-labelledby="ausencia-detalle" className={`${TARJETA} flex flex-col gap-4`}>
      <h2 id="ausencia-detalle" className="font-titular text-3xl font-black text-cancha">Reserva {detalle.codigo}</h2>
      <DatosDelTurno detalle={detalle} />
      {detalle.tipo === "por-marcar" && <MarcarAusente detalle={detalle} alTerminar={alTerminar} />}
      {detalle.tipo === "ausente" && <p>Marcada como ausente a las {horaEnLima(detalle.marcadaEn)}.</p>}
      {detalle.tipo === "ausente" && detalle.corregible && <CorregirAusencia detalle={detalle} alTerminar={alTerminar} />}
    </section>
  );
}

/** Marca que el cliente no se presentó; a administración también le deja corregir una marca por error. */
export function AusenciaDeReserva({ codigo }: { codigo: string }) {
  const consulta = useAusencia(codigo);
  const [resultado, setResultado] = useState<Resultado>();
  if (resultado) return <ResultadoDeLaAusencia resultado={resultado} />;
  if (!consulta) return <CargaDeContenido texto="Consultando la reserva…" />;
  if (consulta.tipo !== "aceptado") return <ErrorGeneral mensaje={mensajeDeRecepcion(consulta)} />;
  return <DetalleDeLaReserva detalle={consulta.cuerpo} alTerminar={setResultado} />;
}
