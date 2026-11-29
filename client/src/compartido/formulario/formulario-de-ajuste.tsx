"use client";

import type { FormEvent, ReactNode } from "react";
import { type FieldValues, FormProvider, type UseFormReturn } from "react-hook-form";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { ErrorGeneral } from "./error-general";

interface FormularioDeAjusteProps<T extends FieldValues> {
  formulario: UseFormReturn<T>;
  enviar: (evento?: FormEvent) => Promise<void>;
  /** Texto del botón, como «Guardar plazo». */
  textoDelBoton: string;
  aviso?: string;
  errorGeneral?: string;
  /** Al lado del botón, como desde cuándo rige. */
  vigencia?: ReactNode;
  children: ReactNode;
}

interface AjusteConTituloProps {
  id: string;
  titulo: string;
  /** Solo si el título y el ejemplo no bastan para entender qué decide. */
  descripcion?: string;
  children: ReactNode;
}

/** Un ajuste dentro de una tarjeta que reúne varios: título, qué decide y su formulario. */
export function AjusteConTitulo({ id, titulo, descripcion, children }: AjusteConTituloProps) {
  return (
    <section aria-labelledby={`${id}-titulo`} className="flex h-full flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h3 id={`${id}-titulo`} className="text-lg font-bold text-tinta">{titulo}</h3>
        {descripcion && <p className="max-w-[44ch] text-sm text-grava">{descripcion}</p>}
      </header>
      {children}
    </section>
  );
}

/** Formulario de un ajuste del local: sus campos, el error general y el botón al pie con el aviso. */
export function FormularioDeAjuste<T extends FieldValues>({ formulario, enviar, textoDelBoton, aviso, errorGeneral, vigencia, children }: FormularioDeAjusteProps<T>) {
  const { isSubmitting } = formulario.formState;
  return (
    <FormProvider {...formulario}>
      <form noValidate onSubmit={enviar} className="flex grow flex-col gap-4">
        {children}
        <ErrorGeneral mensaje={errorGeneral} />
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={BOTON_PRINCIPAL}>
            <TextoDeEnvio enviando={isSubmitting} texto={textoDelBoton} textoAlEnviar="Guardando…" />
          </button>
          <div className="min-w-0 flex-1 basis-48">{vigencia}</div>
          {aviso && <p role="status" className="basis-full text-sm font-semibold text-botella">{aviso}</p>}
        </div>
      </form>
    </FormProvider>
  );
}
