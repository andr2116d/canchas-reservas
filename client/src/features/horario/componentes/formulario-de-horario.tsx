"use client";

import { FormProvider } from "react-hook-form";
import type { HorarioConsultado } from "@/compartido/horario/horario";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { TarjetaDeRegla } from "@/compartido/ui/tarjeta-de-regla";
import { VigenciaDeVersion } from "@/compartido/ui/vigencia-de-version";
import { useHorario } from "../hooks/use-horario";
import { CampoDeHora } from "./campo-de-hora";
import { DiasDistintos } from "./dias-distintos";
import { DiasQueAbre } from "./dias-que-abre";
import { ReservasFueraDeHorario } from "./reservas-fuera-de-horario";
import { SemanaResumida } from "./semana-resumida";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { ErrorGeneral } from "@/compartido/formulario/error-general";


/** Horario de atención: un horario para los días que abre y, si hace falta, días que abren a otra hora. */
export function FormularioDeHorario({ consultado }: { consultado: HorarioConsultado }) {
  const { formulario, enviar, errorGeneral, reservasFuera, confirmando, guardarIgual, revisar } = useHorario(consultado);
  const { isSubmitting } = formulario.formState;
  const { vigente } = consultado;

  return (
    <TarjetaDeRegla
      id="horario"
      titulo="Horario de atención"
      descripcion="Los turnos empiezan a la hora de apertura y siguen uno detrás de otro hasta el cierre."
      vigencia={<VigenciaDeVersion vigente={vigente && { guardadaEn: vigente.guardadoEn, guardadaPor: vigente.guardadoPor }} sinVersion="Todavía no hay horario guardado: no se ofrecen turnos." categoria="HORARIO" />}
    >
      <FormProvider {...formulario}>
        <form noValidate onSubmit={enviar} className="flex flex-col gap-6">
          <DiasQueAbre />
          <div className="flex flex-col gap-4 border-t border-linea pt-5">
            <div className="flex flex-wrap gap-x-5 gap-y-4 sm:gap-x-8">
              <CampoDeHora nombre="abre" id="horario-abre" etiqueta="Abre" ayuda="Empieza el primer turno." />
              <CampoDeHora nombre="cierra" id="horario-cierra" etiqueta="Cierra" ayuda="Termina el último turno. Hasta las 24:00." hastaMedianoche />
              <CampoDeHora nombre="inicioDeLaNoche" id="horario-noche" etiqueta="Precio de noche desde" ayuda="Antes de esta hora se cobra el precio de día." />
            </div>
            <DiasDistintos />
          </div>
          <div className="border-t border-linea pt-5">
            <SemanaResumida />
          </div>
          <ErrorGeneral mensaje={errorGeneral} />
          {reservasFuera && <ReservasFueraDeHorario reservas={reservasFuera} confirmando={confirmando} alGuardarIgual={() => void guardarIgual()} alRevisar={revisar} />}
          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={`${BOTON_PRINCIPAL} self-start`}>
            <TextoDeEnvio enviando={isSubmitting} texto="Guardar horario" textoAlEnviar="Guardando…" />
          </button>
        </form>
      </FormProvider>
    </TarjetaDeRegla>
  );
}
