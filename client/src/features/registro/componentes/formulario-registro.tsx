"use client";

import { type FormEvent, type FormEventHandler, useCallback, useRef } from "react";
import { CamposHastaActivar } from "@/compartido/formulario/campos-hasta-activar";
import { useConsultaDelDni } from "../hooks/use-consulta-del-dni";
import type { PasoDelRegistro } from "../hooks/use-registrar-jugador";
import { PasoDelContacto } from "./paso-del-contacto";
import { PasoDelJugador } from "./paso-del-jugador";

export interface FormularioRegistroProps {
  paso: PasoDelRegistro;
  alContinuar: (bloqueado: boolean) => void;
  alVolver: () => void;
  alEnviarRegistro: FormEventHandler<HTMLFormElement>;
  errorGeneral?: string;
}

/**
 * El registro en dos pasos que caben en la pantalla. El paso que no se ve queda oculto, no se
 * desmonta: así no se pierden los nombres que trajo el DNI. Enter en el paso 1 continúa.
 */
export function FormularioRegistro({ paso, alContinuar, alVolver, alEnviarRegistro, errorGeneral }: FormularioRegistroProps) {
  const formulario = useRef<HTMLFormElement>(null);
  const consulta = useConsultaDelDni(useCallback(() => formulario.current, []));
  const bloqueado = consulta.estado === "con-cuenta" || consulta.estado === "consultando";
  const continuar = () => alContinuar(bloqueado);
  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    if (paso === 2) return alEnviarRegistro(evento);
    evento.preventDefault();
    continuar();
  };

  return (
    <form ref={formulario} noValidate onSubmit={enviar}>
      <CamposHastaActivar>
        <div hidden={paso !== 1}>
          <PasoDelJugador consulta={consulta} alContinuar={continuar} />
        </div>
        <div hidden={paso !== 2}>
          <PasoDelContacto errorGeneral={errorGeneral} alVolver={alVolver} />
        </div>
      </CamposHastaActivar>
    </form>
  );
}
