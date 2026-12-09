"use client";

import { useFormContext } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { filtrarCelular } from "@/compartido/formulario/filtros-de-entrada";
import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import type { DatosRegistro } from "../esquemas/registro.schema";
import { AceptacionLegalDelRegistro } from "./aceptacion-legal-del-registro";
import { CampoContrasena } from "./campo-contrasena";
import { EncabezadoDelPaso } from "./encabezado-del-paso";
import { TrazoDelRegistro } from "./trazos-del-registro";

/** Paso 2: cómo contactarlo, con qué entra y la firma de los términos; aquí se crea la cuenta. */
export function PasoDelContacto({ errorGeneral, alVolver }: { errorGeneral?: string; alVolver: () => void }) {
  const { formState } = useFormContext<DatosRegistro>();

  return (
    <section className="flex flex-col gap-4">
      <EncabezadoDelPaso paso={2} titulo="Contacto y acceso" explicacion="Entras con tu correo. Al celular te avisamos de tus reservas." />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoDeTexto nombre="celular" etiqueta="Celular" type="tel" inputMode="numeric" autoComplete="tel-national" filtrarEntrada={filtrarCelular} />
        <CampoDeTexto nombre="correo" etiqueta="Correo" type="email" autoComplete="email" spellCheck={false} maxLength={LARGOS.correo} />
      </div>
      <CampoContrasena />
      <div className="mt-2 flex flex-col gap-1">
        <h2 className="font-titular text-2xl leading-tight font-extrabold text-tinta">Firma tu ficha</h2>
        <p className="text-sm text-grava">Lee lo importante y acepta para crear tu cuenta.</p>
      </div>
      <AceptacionLegalDelRegistro />
      <ErrorGeneral mensaje={errorGeneral} />
      <div className="mt-2 flex gap-3">
        <button type="button" onClick={alVolver} className={BOTON_SECUNDARIO}>
          Atrás
        </button>
        <button type="submit" disabled={formState.isSubmitting} aria-busy={formState.isSubmitting} className={`${BOTON_PRINCIPAL} flex-1`}>
          <TextoDeEnvio enviando={formState.isSubmitting} texto="Crear mi cuenta" textoAlEnviar="Creando tu cuenta…" />
        </button>
      </div>
      <p className="flex items-center justify-center gap-2 text-sm text-grava">
        <TrazoDelRegistro nombre="candado" className="size-4" />
        Guardamos tus datos personales cifrados.
      </p>
    </section>
  );
}
