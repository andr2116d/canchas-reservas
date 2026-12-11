"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import type { DatosDelFormularioDelLocal } from "../esquemas/datos-del-local.schema";

const filtrarTelefono = digitosHasta(9);
const ENLACE =
  "w-fit py-0.5 text-sm font-bold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

/** El celular siempre a la vista; el fijo, solo si el local lo tiene, para no recargar el formulario. */
export function TelefonosDelLocal() {
  const { getValues, setValue } = useFormContext<DatosDelFormularioDelLocal>();
  const [conFijo, setConFijo] = useState(() => getValues("fijo") !== "");
  const quitarFijo = () => {
    setValue("fijo", "", { shouldDirty: true, shouldValidate: true });
    setConFijo(false);
  };

  return (
    <div className="flex flex-col gap-2">
      {conFijo && <p className="text-sm text-grava">Basta con uno: celular o fijo.</p>}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="w-44">
          <CampoDeTexto nombre="celular" id="local-celular" etiqueta="Celular" opcional={conFijo} inputMode="numeric" autoComplete="off" filtrarEntrada={filtrarTelefono} ayuda="9 dígitos." />
        </div>
        {conFijo ? (
          <div className="flex flex-col gap-1">
            <div className="w-56">
              <CampoDeTexto nombre="fijo" id="local-fijo" etiqueta="Teléfono fijo" opcional inputMode="numeric" autoComplete="off" filtrarEntrada={filtrarTelefono} ayuda="Con el código de ciudad: 044…" />
            </div>
            <button type="button" onClick={quitarFijo} className={ENLACE}>Quitar teléfono fijo</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConFijo(true)} className={`${ENLACE} mt-8`}>Agregar teléfono fijo</button>
        )}
      </div>
    </div>
  );
}
