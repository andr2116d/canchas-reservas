"use client";

import { useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { CampoDeAreaDeTexto } from "@/compartido/formulario/campo-de-area-de-texto";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import type { Conteo } from "../api";
import { esquemaDeConteo, leerConteo } from "../schemas";
import { dinero } from "./resumen-de-caja";

function ConfirmacionDeCierre({ correccion, enviando, volver }: {
  correccion: boolean; enviando: boolean; volver: () => void;
}) {
  return (
    <section aria-label="Confirmación" className="space-y-3 rounded-xl border border-linea p-4">
      <p role="status">{correccion ? "La corrección quedará guardada junto al cierre original." : "El cierre quedará guardado y no se podrá modificar."}</p>
      <div className="flex flex-wrap gap-2">
        <button className={BOTON_PRINCIPAL} disabled={enviando} type="submit">
          {enviando ? "Guardando…" : correccion ? "Confirmar corrección" : "Confirmar cierre"}
        </button>
        <button className={BOTON_SECUNDARIO} disabled={enviando} type="button" onClick={volver}>Volver</button>
      </div>
    </section>
  );
}

function CamposDelConteo({ correccion, deshabilitado, diferencia }: {
  correccion: boolean; deshabilitado: boolean; diferencia: number | null;
}) {
  return (
    <fieldset disabled={deshabilitado} className="space-y-4">
      <legend className="mb-3 text-xl font-bold">{correccion ? "Corregir el conteo" : "Contar el efectivo"}</legend>
      <CampoDeTexto nombre="efectivoContado" etiqueta="Efectivo contado" inputMode="decimal" prefijo="S/" />
      {diferencia !== null && (
        <p aria-live="polite" className="font-bold tabular-nums">
          {diferencia === 0 ? "Sin diferencia" : diferencia > 0 ? "Sobrante" : "Faltante"} · {dinero(Math.abs(diferencia))}
        </p>
      )}
      <CampoDeAreaDeTexto nombre="observacion" etiqueta="Observación" maximo={300}
        opcional={diferencia === null || diferencia === 0} ayuda="Si hay diferencia, escribe de 10 a 300 caracteres." />
    </fieldset>
  );
}

export function FormularioDeCierre({ esperado, guardar, alGuardar, inicial, correccion = false }: {
  esperado: number;
  guardar: (datos: Conteo) => Promise<RespuestaDeLaApi<undefined>>;
  alGuardar: () => void;
  inicial?: Conteo;
  correccion?: boolean;
}) {
  const formulario = useForm<Conteo>({
    resolver: zodResolver(esquemaDeConteo(esperado)),
    defaultValues: inicial ?? { efectivoContado: "", observacion: "" },
  });
  const contado = leerConteo(useWatch({ control: formulario.control, name: "efectivoContado" }).trim());
  const diferencia = contado === null ? null : contado - esperado;
  const [confirmar, setConfirmar] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState("");
  const { isSubmitting } = formulario.formState;
  const accion = correccion ? "Guardar corrección" : "Cerrar caja";

  const enviar = formulario.handleSubmit(async (datos) => {
    setErrorGeneral("");
    if (!confirmar) {
      setConfirmar(true);
      return;
    }
    const respuesta = await guardar(datos);
    if (respuesta.tipo === "aceptado") {
      alGuardar();
      return;
    }
    setConfirmar(false);
    setErrorGeneral(respuesta.mensaje);
    if (respuesta.tipo === "rechazado") {
      for (const campo of ["efectivoContado", "observacion"] as const) {
        if (respuesta.errores[campo]) formulario.setError(campo, { message: respuesta.errores[campo] });
      }
    }
  });

  return (
    <FormProvider {...formulario}>
      <form noValidate onSubmit={enviar} className={`${TARJETA} space-y-4`}>
        <CamposDelConteo correccion={correccion} deshabilitado={confirmar || isSubmitting} diferencia={diferencia} />
        {errorGeneral && <p role="alert" className="text-error">{errorGeneral}</p>}
        {confirmar
          ? <ConfirmacionDeCierre correccion={correccion} enviando={isSubmitting} volver={() => setConfirmar(false)} />
          : <button className={BOTON_PRINCIPAL} type="submit" disabled={isSubmitting}>{accion}</button>}
      </form>
    </FormProvider>
  );
}
