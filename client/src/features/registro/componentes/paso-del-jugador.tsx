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
    <section className="flex flex-col gap-2.5 sm:gap-3">
      <EncabezadoDelPaso paso={1} titulo="Quién juega" explicacion="La reserva queda a tu nombre." />
      <DocumentoYNombres consulta={consulta} />
      <div className="grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-2.5 sm:gap-4">
        <CampoDeFechaDeNacimiento ayuda="Debes tener 18 años cumplidos." />
        <CampoDeTexto nombre="dorsal" etiqueta="Dorsal" opcional inputMode="numeric" filtrarEntrada={filtrarDorsal} placeholder="Del 1 al 99" />
      </div>
      <button type="button" onClick={alContinuar} className={`${BOTON_PRINCIPAL} w-full`}>
        Continuar
      </button>
    </section>
  );
}
