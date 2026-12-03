"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { CampoDeAreaDeTexto } from "@/compartido/formulario/campo-de-area-de-texto";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { diaLargo } from "@/compartido/ui/textos-del-local";
import { type DatosDeReubicacion, esquemaDeReubicacion, LARGO_DEL_MOTIVO } from "../esquemas/reubicacion.schema";
import { useReubicacion } from "../hooks/use-reubicacion";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";
import { type OpcionesDeReubicacion, type ReubicacionRealizada, reubicarReserva } from "../servicios/reubicacion.api";

/** De quién es la reserva, dónde está y cuándo es: así recepción confirma que es la correcta. */
function LaReserva({ reserva }: { reserva: OpcionesDeReubicacion["reserva"] }) {
  const datos = [
    ["Cliente", reserva.cliente],
    ["Cancha actual", reserva.cancha],
    ["Turno", `${diaLargo(reserva.fecha)}, ${reserva.desde}–${reserva.hasta}`],
  ];
  return (
    <dl aria-label={`Reserva ${reserva.codigo}`} className="grid gap-2 rounded-xl bg-tiza p-4 sm:grid-cols-3">
      {datos.map(([texto, valor]) => (
        <div key={texto}>
          <dt className="text-sm text-grava">{texto}</dt>
          <dd className="font-bold text-cancha first-letter:uppercase">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function ElegirCancha({ canchas }: { canchas: OpcionesDeReubicacion["canchas"] }) {
  const { register, formState } = useFormContext<DatosDeReubicacion>();
  const mensaje = formState.errors.canchaId?.message;
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={mensaje ? "canchaId-error" : undefined}>
      <legend className="mb-1 font-bold text-tinta">Cancha a la que pasa</legend>
      {canchas.map(({ id, nombre, tieneIluminacion }) => (
        <label key={id} className="flex cursor-pointer gap-3 rounded-xl border border-linea bg-papel px-4 py-3 has-checked:border-botella">
          <input type="radio" value={String(id)} className="mt-1 accent-botella" {...register("canchaId")} />
          <span>
            <span className="block font-bold text-tinta">{nombre}</span>
            <span className="text-sm text-grava">{tieneIluminacion ? "Con luz" : "Solo con luz natural"}</span>
          </span>
        </label>
      ))}
      {mensaje && (
        <p id="canchaId-error" role="alert" className="text-sm font-semibold text-error">
          {mensaje}
        </p>
      )}
    </fieldset>
  );
}

interface FormularioProps {
  opciones: OpcionesDeReubicacion;
  alReubicar: (resultado: ReubicacionRealizada) => void;
  /** Una cancha se ocupó antes de confirmar: se vuelven a pedir las que quedan libres. */
  alOcuparse: (mensaje: string) => void;
  /** Un error que no es de un campo; sin mensaje, borra el anterior. */
  alFallar: (mensaje?: string) => void;
}

function Formulario({ opciones, alReubicar, alOcuparse, alFallar }: FormularioProps) {
  const formulario = useForm<DatosDeReubicacion>({ resolver: zodResolver(esquemaDeReubicacion), defaultValues: { canchaId: "", motivo: "" } });
  const { isSubmitting } = formulario.formState;
  const enviar = formulario.handleSubmit(async ({ canchaId, motivo }) => {
    alFallar();
    const respuesta = await reubicarReserva(opciones.reserva.codigo, Number(canchaId), motivo.trim());
    if (respuesta.tipo === "aceptado") return alReubicar(respuesta.cuerpo);
    if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length) return marcarErroresDelServer(formulario, respuesta.errores);
    if (respuesta.tipo === "rechazado" && respuesta.estado === 409) {
      formulario.setValue("canchaId", "");
      return alOcuparse(mensajeDeRecepcion(respuesta));
    }
    alFallar(mensajeDeRecepcion(respuesta));
  });
  return (
    <FormProvider {...formulario}>
      <form noValidate className="flex flex-col gap-5" onSubmit={enviar}>
        <p>Se mantienen el horario, el precio y lo pagado. No se cobra nada por el cambio.</p>
        <ElegirCancha canchas={opciones.canchas} />
        <CampoDeAreaDeTexto nombre="motivo" etiqueta="Motivo" maximo={LARGO_DEL_MOTIVO.maximo} filas={3} ayuda={`Qué falló. El cliente lo verá en su reserva. De ${LARGO_DEL_MOTIVO.minimo} a ${LARGO_DEL_MOTIVO.maximo} caracteres.`} />
        <button type="submit" className={`${BOTON_PRINCIPAL} self-start`} disabled={isSubmitting}>
          <TextoDeEnvio enviando={isSubmitting} texto="Reubicar reserva" textoAlEnviar="Reubicando…" />
        </button>
      </form>
    </FormProvider>
  );
}

/** Sin una cancha libre del mismo tipo, lo que corresponde es cancelar por la falla del local. */
function SinCanchas({ cancelarPorFalla }: { cancelarPorFalla: string }) {
  return (
    <>
      <p role="status">No hay una cancha del mismo tipo libre durante todo ese turno.</p>
      <p>Como no se puede reubicar, cancela la reserva por la falla del local: se devuelve el 100 % de lo pagado.</p>
      <Link href={cancelarPorFalla} className={`${BOTON_SECUNDARIO} self-start`}>
        Cancelar por falla del local
      </Link>
    </>
  );
}

function Reubicada({ resultado, volverA }: { resultado: ReubicacionRealizada; volverA: string }) {
  return (
    <section className={`${TARJETA} flex flex-col items-start gap-3`}>
      <h2 className="font-titular text-3xl font-black text-cancha">Reserva reubicada</h2>
      <p role="status">{`Reserva ${resultado.codigo} · Pasó de ${resultado.canchaAnterior} a ${resultado.canchaNueva}. Le avisamos al cliente.`}</p>
      <Link href={volverA} className={BOTON_SECUNDARIO}>
        Volver
      </Link>
    </section>
  );
}

interface ReubicarReservaProps {
  codigo: string;
  /** A dónde vuelve recepción al terminar. */
  volverA: string;
  /** El enlace a cancelar la reserva por falla del local, si no hay cancha libre. */
  cancelarPorFalla: string;
}

/** Recepción pasa una reserva afectada por una falla a otra cancha del mismo tipo, en el mismo horario. */
export function ReubicarReserva({ codigo, volverA, cancelarPorFalla }: ReubicarReservaProps) {
  const { consulta, recargar } = useReubicacion(codigo);
  const [resultado, setResultado] = useState<ReubicacionRealizada>();
  const [error, setError] = useState<string>();
  if (resultado) return <Reubicada resultado={resultado} volverA={volverA} />;
  if (!consulta) return <CargaDeContenido texto="Buscando canchas libres…" />;
  if (consulta.tipo !== "aceptado") return <ErrorGeneral mensaje={mensajeDeRecepcion(consulta)} />;
  const { cuerpo: opciones } = consulta;
  return (
    <section aria-label="Reubicar la reserva" className={`${TARJETA} flex max-w-3xl flex-col gap-5`}>
      <LaReserva reserva={opciones.reserva} />
      <ErrorGeneral mensaje={error} />
      {opciones.canchas.length === 0 ? (
        <SinCanchas cancelarPorFalla={cancelarPorFalla} />
      ) : (
        <Formulario
          opciones={opciones}
          alReubicar={setResultado}
          alOcuparse={(mensaje) => {
            setError(mensaje);
            recargar();
          }}
          alFallar={setError}
        />
      )}
    </section>
  );
}
