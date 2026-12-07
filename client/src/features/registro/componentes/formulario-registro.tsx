"use client";

import type { FormEventHandler, ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { CamposHastaActivar } from "@/compartido/formulario/campos-hasta-activar";
import { filtrarCelular, filtrarDorsal } from "@/compartido/formulario/filtros-de-entrada";
import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import type { DatosRegistro } from "../esquemas/registro.schema";
import { AceptacionLegalDelRegistro } from "./aceptacion-legal-del-registro";
import { DocumentoYNombres } from "./documento-y-nombres";
import { TrazoDelRegistro } from "./trazos-del-registro";
import { CampoContrasena } from "./campo-contrasena";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";

interface GrupoProps {
  paso: number;
  titulo: string;
  explicacion: string;
  children: ReactNode;
}

/** Un paso del registro, con su número y una línea que explica para qué se piden los datos. */
function Grupo({ paso, titulo, explicacion, children }: GrupoProps) {
  return (
    <section className="flex flex-col gap-4 border-t border-linea pt-6 first-of-type:border-t-0 first-of-type:pt-0">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-cancha font-titular text-lg font-black text-capitan">
          {paso}
        </span>
        <div>
          <h2 className="font-titular text-2xl leading-tight font-extrabold text-tinta">{titulo}</h2>
          <p className="text-sm text-grava">{explicacion}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** Quién es el jugador: documento, nombre, edad y dorsal. */
function GrupoDelJugador() {
  return (
    <Grupo paso={1} titulo="Quién juega" explicacion="Eres el titular: reservas y pagas por tu equipo.">
      <DocumentoYNombres />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoDeTexto nombre="fechaNacimiento" etiqueta="Fecha de nacimiento" type="date" autoComplete="bday" ayuda="Debes tener 18 años cumplidos." />
        <CampoDeTexto nombre="dorsal" etiqueta="Dorsal" opcional inputMode="numeric" filtrarEntrada={filtrarDorsal} placeholder="Del 1 al 99" />
      </div>
    </Grupo>
  );
}

/** Cómo contactarlo y con qué entra a su cuenta. */
function GrupoDeContactoYAcceso() {
  return (
    <Grupo paso={2} titulo="Contacto y acceso" explicacion="Entras con tu correo. Al celular te avisamos de tus reservas.">
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoDeTexto nombre="celular" etiqueta="Celular" type="tel" inputMode="numeric" autoComplete="tel-national" filtrarEntrada={filtrarCelular} />
        <CampoDeTexto nombre="correo" etiqueta="Correo" type="email" autoComplete="email" spellCheck={false} maxLength={LARGOS.correo} />
      </div>
      <CampoContrasena />
    </Grupo>
  );
}

export interface FormularioRegistroProps {
  alEnviarRegistro: FormEventHandler<HTMLFormElement>;
  errorGeneral?: string;
}

/** Datos de la cuenta agrupados por para qué sirven. */
export function FormularioRegistro({ alEnviarRegistro, errorGeneral }: FormularioRegistroProps) {
  const { formState } = useFormContext<DatosRegistro>();

  return (
    <form noValidate onSubmit={alEnviarRegistro}>
      <CamposHastaActivar className="flex flex-col gap-6">
        <GrupoDelJugador />
        <GrupoDeContactoYAcceso />
        <Grupo paso={3} titulo="Firma tu ficha" explicacion="Lee lo importante y acepta para crear tu cuenta.">
          <AceptacionLegalDelRegistro />
          {errorGeneral && (
            <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm font-medium text-error">
              {errorGeneral}
            </p>
          )}
          <button
            type="submit"
            disabled={formState.isSubmitting}
            aria-busy={formState.isSubmitting}
            className="rounded-xl bg-botella px-6 py-4 text-base font-bold text-papel transition-colors hover:bg-botella-oscura focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-botella disabled:cursor-wait disabled:opacity-70"
          >
            <TextoDeEnvio enviando={formState.isSubmitting} texto="Crear mi cuenta" textoAlEnviar="Creando tu cuenta…" />
          </button>
          <p className="-mt-1 flex items-center justify-center gap-2 text-sm text-grava">
            <TrazoDelRegistro nombre="candado" className="size-4" />
            Guardamos tus datos personales cifrados.
          </p>
        </Grupo>
      </CamposHastaActivar>
    </form>
  );
}
