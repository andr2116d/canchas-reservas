"use client";

import { useWatch } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import { AjusteConTitulo, FormularioDeAjuste } from "@/compartido/formulario/formulario-de-ajuste";
import { type AvisoDeGuardado, useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { VersionesAnteriores } from "@/compartido/ui/versiones-anteriores";
import { VigenciaDeVersion } from "@/compartido/ui/vigencia-de-version";
import { esquemaDelPlazo } from "../esquemas/plazo-de-pago.schema";
import { guardarPlazo } from "../servicios/plazo-de-pago.api";
import type { PlazoConsultado } from "../servicios/plazo-de-pago";
import { duracionLegible } from "../utilidades/duracion-legible";

const AVISOS: Record<AvisoDeGuardado, string> = {
  guardado: "Plazo guardado. Rige para las reservas nuevas; las ya separadas vencen a su hora.",
  "sin-cambios": "No había cambios: el plazo sigue igual.",
};

/** Lo que significan los minutos escritos, en horas si pasan de una. */
function EsperaDelTurno() {
  const minutos = useWatch<{ minutos: string }, "minutos">({ name: "minutos" });
  if (!esquemaDelPlazo.safeParse({ minutos }).success) return null;
  return (
    <p className="rounded-xl bg-tiza p-3.5 text-sm text-grava">
      El turno espera el pago <strong className="text-tinta tabular-nums">{duracionLegible(Number(minutos))}</strong>, o hasta que empiece si es antes.
    </p>
  );
}

/** Cuánto tiempo hay para pagar el adelanto antes de que el turno se libere solo. */
export function AjusteDelPlazo({ consultado }: { consultado: PlazoConsultado }) {
  const { formulario, enviar, aviso, errorGeneral } = useFormularioDeVersion({
    esquema: esquemaDelPlazo,
    valoresIniciales: { minutos: String(consultado.vigente?.minutos ?? consultado.porDefecto) },
    guardar: guardarPlazo,
  });

  return (
    <AjusteConTitulo id="plazo" titulo="Plazo para pagar" descripcion="Si el adelanto no se paga a tiempo, el turno se libera solo.">
      <FormularioDeAjuste
        formulario={formulario}
        enviar={enviar}
        textoDelBoton="Guardar plazo"
        aviso={aviso && AVISOS[aviso]}
        errorGeneral={errorGeneral}
        vigencia={<VigenciaDeVersion vigente={consultado.vigente} sinVersion={`Rige el plazo por defecto: ${consultado.porDefecto} minutos.`} falta={false} />}
      >
        <div className="w-44">
          <CampoDeTexto nombre="minutos" id="plazo-minutos" etiqueta="Minutos para pagar" ayuda="De 1 a 1440 (24 h)." inputMode="numeric" autoComplete="off" filtrarEntrada={digitosHasta(4)} sufijo="min" destacado />
        </div>
        <EsperaDelTurno />
      </FormularioDeAjuste>
      <VersionesAnteriores titulo="Plazos" versiones={consultado.historial.slice(1)} resumen={(version) => `${version.minutos} min`} />
    </AjusteConTitulo>
  );
}
