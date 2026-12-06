"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useDesafioAntiBots } from "@/compartido/desafio/use-desafio-anti-bots";
import type { DatosRegistro } from "../esquemas/registro.schema";
import { consultarDni, type ResultadoDeLaConsulta } from "../servicios/consulta-de-dni.api";

export type EstadoDeLaConsulta = ResultadoDeLaConsulta["tipo"] | "esperando-dni" | "consultando" | "sin-consulta";

export const DNI_CON_CUENTA = "Ya existe una cuenta con este documento.";
const DNI_COMPLETO = /^\d{8}$/;
const NOMBRES_BLOQUEADOS: EstadoDeLaConsulta[] = ["esperando-dni", "consultando", "con-cuenta", "encontrado"];

/** Pone o quita los nombres que trajo la búsqueda, sin tocar los que se escribieron a mano. */
function useNombresDeLaBusqueda() {
  const { setValue, setError, trigger } = useFormContext<DatosRegistro>();
  const llenados = useRef(false);
  const escribir = useCallback(
    (nombres: string, apellidos: string) => {
      const opciones = { shouldDirty: true, shouldValidate: nombres !== "" };
      setValue("nombres", nombres, opciones);
      setValue("apellidos", apellidos, opciones);
    },
    [setValue],
  );
  const vaciar = useCallback(() => {
    if (llenados.current) escribir("", "");
    llenados.current = false;
  }, [escribir]);
  const aplicar = useCallback(
    async (resultado: ResultadoDeLaConsulta) => {
      if (resultado.tipo === "encontrado") {
        escribir(resultado.nombres, resultado.apellidos);
        llenados.current = true;
        return;
      }
      vaciar();
      if (resultado.tipo !== "con-cuenta") return;
      // La validación de lo escrito borraría el aviso si terminara después: se espera antes.
      await trigger("numeroDocumento");
      setError("numeroDocumento", { message: DNI_CON_CUENTA });
    },
    [escribir, setError, trigger, vaciar],
  );
  return { aplicar, vaciar };
}

/**
 * Busca los nombres del DNI apenas tiene 8 números, con el desafío anti-bots del formulario.
 * Los nombres quedan bloqueados mientras se espera el DNI o si se encontraron, salvo que se
 * pida corregirlos; si no se encuentran o el documento es un carné, se escriben a mano.
 */
export function useConsultaDelDni(formulario: () => HTMLFormElement | null | undefined) {
  const { control } = useFormContext<DatosRegistro>();
  const [tipoDocumento, numeroDocumento] = useWatch({ control, name: ["tipoDocumento", "numeroDocumento"] });
  const desafio = useDesafioAntiBots(tipoDocumento === "DNI");
  const { aplicar, vaciar } = useNombresDeLaBusqueda();
  const [respuesta, setRespuesta] = useState<{ dni: string; resultado: ResultadoDeLaConsulta }>();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const dni = tipoDocumento === "DNI" && DNI_COMPLETO.test(numeroDocumento) ? numeroDocumento : undefined;
  const { esperar, renovar } = desafio;

  useEffect(() => {
    if (!dni) return;
    let vigente = true;
    void (async () => {
      const elFormulario = formulario();
      const solucion = elFormulario ? await esperar(elFormulario) : null;
      const resultado = await consultarDni(dni, solucion?.desafio);
      renovar();
      if (!vigente) return;
      await aplicar(resultado);
      setCorrigiendo(false);
      setRespuesta({ dni, resultado });
    })();
    return () => {
      vigente = false;
      vaciar();
    };
  }, [dni, formulario, esperar, renovar, aplicar, vaciar]);

  const estado = estadoDeLaConsulta(tipoDocumento, dni, respuesta);
  const nombresBloqueados = NOMBRES_BLOQUEADOS.includes(estado) && !(estado === "encontrado" && corrigiendo);
  return { estado, nombresBloqueados, corrigiendo, setCorrigiendo, desafio };
}

function estadoDeLaConsulta(
  tipoDocumento: string,
  dni: string | undefined,
  respuesta: { dni: string; resultado: ResultadoDeLaConsulta } | undefined,
): EstadoDeLaConsulta {
  if (tipoDocumento !== "DNI") return "sin-consulta";
  if (!dni) return "esperando-dni";
  if (respuesta?.dni !== dni) return "consultando";
  return respuesta.resultado.tipo;
}
