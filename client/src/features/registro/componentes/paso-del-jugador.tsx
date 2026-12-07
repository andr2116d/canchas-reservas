"use client";

import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { filtrarDorsal } from "@/compartido/formulario/filtros-de-entrada";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import type { useConsultaDelDni } from "../hooks/use-consulta-del-dni";
import { DocumentoYNombres } from "./documento-y-nombres";
import { EncabezadoDelPaso } from "./encabezado-del-paso";
import { CampoDeFechaDeNacimiento } from "@/compartido/formulario/campo-de-fecha";

interface PasoDelJugadorProps {
  consulta: ReturnType<typeof useConsultaDelDni>;
  alContinuar: () => void;
}

/** Paso 1: quién juega. Documento, nombres, edad y dorsal; «Continuar» revisa solo este paso. */
export function PasoDelJugador({ consulta, alContinuar }: PasoDelJugadorProps) {
  return (
    <section className="flex flex-col gap-4">
      <EncabezadoDelPaso paso={1} titulo="Quién juega" explicacion="Eres el titular: reservas y pagas por tu equipo." />
      <DocumentoYNombres consulta={consulta} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoDeFechaDeNacimiento ayuda="Debes tener 18 años cumplidos." />
        <CampoDeTexto nombre="dorsal" etiqueta="Dorsal" opcional inputMode="numeric" filtrarEntrada={filtrarDorsal} placeholder="Del 1 al 99" />
      </div>
      <button type="button" onClick={alContinuar} className={`${BOTON_PRINCIPAL} mt-2 w-full`}>
        Continuar
      </button>
    </section>
  );
}
