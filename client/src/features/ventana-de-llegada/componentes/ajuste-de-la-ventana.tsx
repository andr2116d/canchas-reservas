"use client";

import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import { FormularioDeAjuste } from "@/compartido/formulario/formulario-de-ajuste";
import { type AvisoDeGuardado, useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { TarjetaDeRegla } from "@/compartido/ui/tarjeta-de-regla";
import { VersionesAnteriores } from "@/compartido/ui/versiones-anteriores";
import { VigenciaDeVersion } from "@/compartido/ui/vigencia-de-version";
import { esquemaDeVentana } from "../esquemas/ventana-de-llegada.schema";
import { guardarVentanaDeLlegada } from "../servicios/ventana-de-llegada.api";
import type { VentanaConsultada } from "../servicios/ventana-de-llegada";
import { LineaDeLlegada } from "./linea-de-llegada";

const AVISOS: Record<AvisoDeGuardado, string> = {
  guardado: "Ventana guardada. Rige para las reservas nuevas; las ya hechas conservan la suya.",
  "sin-cambios": "No había cambios: la ventana sigue igual.",
};

const filtrarMinutos = digitosHasta(3);

/** Cuánto antes y cuánto después del inicio de un turno puede recepción hacer su check-in. */
export function AjusteDeLaVentana({ consultada }: { consultada: VentanaConsultada }) {
  const { vigente, inicial, historial } = consultada;
  const limites = vigente ?? inicial;
  const { formulario, enviar, aviso, errorGeneral } = useFormularioDeVersion({
    esquema: esquemaDeVentana,
    valoresIniciales: { minutosAntes: String(limites.minutosAntes), minutosDespues: String(limites.minutosDespues) },
    guardar: guardarVentanaDeLlegada,
  });
  const sinVersion = `Rige la ventana inicial: ${inicial.minutosAntes} min antes y ${inicial.minutosDespues} min después.`;

  return (
    <TarjetaDeRegla id="ventana" titulo="Ventana de check-in" descripcion="Cuánto antes y cuánto después de la hora de inicio de un turno puede recepción hacer su check-in.">
      <FormularioDeAjuste formulario={formulario} enviar={enviar} textoDelBoton="Guardar ventana" aviso={aviso && AVISOS[aviso]} errorGeneral={errorGeneral} vigencia={<VigenciaDeVersion vigente={vigente} sinVersion={sinVersion} falta={false} />}>
        <div className="grid items-start gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-8">
          <div className="grid grid-cols-2 gap-4 sm:w-fit sm:*:w-36">
            <CampoDeTexto nombre="minutosAntes" id="ventana-antes" etiqueta="Antes del inicio" ayuda="Minutos, de 0 a 120." inputMode="numeric" autoComplete="off" filtrarEntrada={filtrarMinutos} sufijo="min" destacado />
            <CampoDeTexto nombre="minutosDespues" id="ventana-despues" etiqueta="Después del inicio" ayuda="Minutos, de 0 a 120." inputMode="numeric" autoComplete="off" filtrarEntrada={filtrarMinutos} sufijo="min" destacado />
          </div>
          <LineaDeLlegada />
        </div>
      </FormularioDeAjuste>
      <VersionesAnteriores titulo="Ventanas" versiones={historial.slice(1)} resumen={(version) => `${version.minutosAntes} min antes · ${version.minutosDespues} min después`} />
    </TarjetaDeRegla>
  );
}
