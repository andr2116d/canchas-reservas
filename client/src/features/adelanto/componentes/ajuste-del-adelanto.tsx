"use client";

import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import { AjusteConTitulo, FormularioDeAjuste } from "@/compartido/formulario/formulario-de-ajuste";
import { VersionesAnteriores } from "@/compartido/ui/versiones-anteriores";
import { VigenciaDeVersion } from "@/compartido/ui/vigencia-de-version";
import { useAdelanto } from "../hooks/use-adelanto";
import type { AdelantoConsultado } from "../servicios/adelanto";
import { RepartoDelPago } from "./reparto-del-pago";

/** Porcentaje del precio del turno que se paga como mínimo para separarlo, igual para todo el local. */
export function AjusteDelAdelanto({ consultado }: { consultado: AdelantoConsultado }) {
  const { formulario, enviar, errorGeneral } = useAdelanto(consultado);

  return (
    <AjusteConTitulo id="adelanto" titulo="Adelanto mínimo">
      <FormularioDeAjuste
        formulario={formulario}
        enviar={enviar}
        textoDelBoton="Guardar adelanto"
        errorGeneral={errorGeneral}
        vigencia={<VigenciaDeVersion vigente={consultado.vigente} sinVersion="Sin guardar: los turnos muestran «Adelanto por definir»." />}
      >
        <div className="w-44">
          <CampoDeTexto nombre="porcentaje" id="adelanto-porcentaje" etiqueta="Porcentaje del precio" ayuda="De 1 a 100." inputMode="numeric" autoComplete="off" filtrarEntrada={digitosHasta(3)} sufijo="%" destacado />
        </div>
        <RepartoDelPago />
      </FormularioDeAjuste>
      <VersionesAnteriores titulo="Adelantos" versiones={consultado.historial.slice(1)} resumen={(version) => `${version.porcentaje} %`} />
    </AjusteConTitulo>
  );
}
