"use client";

import { useWatch } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import { FormularioDeAjuste } from "@/compartido/formulario/formulario-de-ajuste";
import { TarjetaDeRegla } from "@/compartido/ui/tarjeta-de-regla";
import { VigenciaDeVersion } from "@/compartido/ui/vigencia-de-version";
import { esquemaDelTope, type DatosDelTope } from "../esquemas/tope-de-turnos.schema";
import { useAjusteDelTope } from "../hooks/use-ajuste-del-tope";
import type { TopeConsultado } from "../servicios/tope-de-turnos";
import { horasDelTope, type TurnoDelTipo } from "../utilidades/horas-del-tope";

const filtrarTurnos = digitosHasta(2);

/** Lo que significa el tope escrito: cuántos turnos y, si se sabe, cuántas horas en cada tipo. */
function LoQueSignifica({ tipos }: { tipos: TurnoDelTipo[] }) {
  const turnos = useWatch<DatosDelTope, "turnos">({ name: "turnos" });
  const valido = esquemaDelTope.safeParse({ turnos }).success;
  const cantidad = Number(turnos);
  const horas = valido ? horasDelTope(cantidad, tipos) : undefined;
  const texto = cantidad === 1 ? "Hasta 1 turno seguido" : `Hasta ${cantidad} turnos seguidos`;
  return (
    <p role="status" className="rounded-xl bg-tiza p-3.5 text-sm text-grava empty:hidden">
      {valido && (horas ? `${texto}: ${horas}.` : `${texto}.`)}
    </p>
  );
}

/** Cuántos turnos seguidos, en la misma cancha, puede tener una reserva hecha en la web. */
export function AjusteDelTope({ consultado, tipos }: { consultado: TopeConsultado; tipos: TurnoDelTipo[] }) {
  const { formulario, enviar, errorGeneral } = useAjusteDelTope(consultado);
  const vigente = consultado.guardadaEn && consultado.guardadaPor ? { guardadaEn: consultado.guardadaEn, guardadaPor: consultado.guardadaPor } : null;

  return (
    <TarjetaDeRegla id="tope" titulo="Turnos seguidos por reserva" descripcion="Cuántos turnos seguidos, en la misma cancha, puede separar alguien en una sola reserva desde la web. Recepción no tiene este límite.">
      <FormularioDeAjuste
        formulario={formulario}
        enviar={enviar}
        textoDelBoton="Guardar turnos"
        errorGeneral={errorGeneral}
        vigencia={<VigenciaDeVersion vigente={vigente} sinVersion={`Rige el tope por defecto: ${consultado.turnos} turnos.`} falta={false} categoria="TOPE_DE_TURNOS" />}
      >
        <div className="grid items-start gap-4 md:grid-cols-[auto_minmax(0,1fr)] md:gap-8">
          <div className="w-40">
            <CampoDeTexto nombre="turnos" id="tope-turnos" etiqueta="Turnos seguidos" ayuda="De 1 a 24." inputMode="numeric" autoComplete="off" filtrarEntrada={filtrarTurnos} sufijo="turnos" destacado />
          </div>
          <LoQueSignifica tipos={tipos} />
        </div>
      </FormularioDeAjuste>
    </TarjetaDeRegla>
  );
}
