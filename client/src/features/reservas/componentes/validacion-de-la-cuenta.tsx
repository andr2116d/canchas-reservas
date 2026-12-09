"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useConsulta } from "@/compartido/api/use-consulta";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { filtrarCarneExtranjeria, filtrarDni } from "@/compartido/formulario/filtros-de-entrada";
import { marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { type DatosDeValidacion, esquemaDeValidacion } from "../esquemas/validacion-de-identidad.schema";
import { consultarIdentidad, type IdentidadDelCliente, validarIdentidad } from "../servicios/identidad-del-cliente.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";
import { CampoDeFechaDeNacimiento } from "@/compartido/formulario/campo-de-fecha";

const NOMBRE_DEL_DOCUMENTO = { DNI: "DNI", CARNE_EXTRANJERIA: "carné de extranjería" } as const;

/** Los datos del documento físico: el número y la fecha se copian; los nombres se corrigen si hace falta. */
function FormularioDeValidacion({ clienteId, identidad, alValidar }: { clienteId: number; identidad: IdentidadDelCliente; alValidar: () => void }) {
  const [error, setError] = useState<string>();
  const formulario = useForm<DatosDeValidacion>({
    resolver: zodResolver(esquemaDeValidacion),
    defaultValues: { nombres: identidad.nombres, apellidos: identidad.apellidos, fechaNacimiento: "", tipoDocumento: identidad.tipoDocumento, numeroDocumento: "" },
  });
  const { isSubmitting } = formulario.formState;
  const esDni = identidad.tipoDocumento === "DNI";
  const enviar = formulario.handleSubmit(async ({ numeroDocumento, nombres, apellidos, fechaNacimiento }) => {
    setError(undefined);
    const respuesta = await validarIdentidad(clienteId, { numeroDocumento, nombres, apellidos, fechaNacimiento });
    if (respuesta.tipo === "aceptado") return alValidar();
    if (respuesta.tipo === "rechazado" && Object.keys(respuesta.errores).length) marcarErroresDelServer(formulario, respuesta.errores);
    else setError(mensajeDeRecepcion(respuesta));
  });

  return (
    <FormProvider {...formulario}>
      <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoDeTexto nombre="numeroDocumento" etiqueta={esDni ? "Número de DNI" : "Número de carné"} inputMode={esDni ? "numeric" : "text"} filtrarEntrada={esDni ? filtrarDni : filtrarCarneExtranjeria} autoComplete="off" spellCheck={false} />
          <CampoDeFechaDeNacimiento />
          <CampoDeTexto nombre="nombres" etiqueta="Nombres" ayuda="Corrígelos si no son los del documento." />
          <CampoDeTexto nombre="apellidos" etiqueta="Apellidos" />
        </div>
        <ErrorGeneral mensaje={error} />
        <button type="submit" disabled={isSubmitting} className={`${BOTON_PRINCIPAL} self-start`}>
          <TextoDeEnvio enviando={isSubmitting} texto="Validar cuenta" textoAlEnviar="Validando…" />
        </button>
      </form>
    </FormProvider>
  );
}

/**
 * Si la cuenta del titular falta validar, recepción la valida con su documento físico: copia el
 * número y la fecha, que compara el server, y corrige los nombres. Si vino otra persona, se omite.
 */
export function ValidacionDeLaCuenta({ titularId }: { titularId: number }) {
  const consultar = useCallback((senal: AbortSignal) => consultarIdentidad(titularId, senal), [titularId]);
  const { respuesta } = useConsulta(consultar);
  const [abierta, setAbierta] = useState(false);
  const [validada, setValidada] = useState(false);
  if (respuesta?.tipo !== "aceptado" || respuesta.cuerpo.validadaEn) return null;
  const identidad = respuesta.cuerpo;
  const documento = NOMBRE_DEL_DOCUMENTO[identidad.tipoDocumento];

  return (
    <section aria-labelledby="validacion-de-la-cuenta" className={`${TARJETA} mt-4 flex flex-col gap-4`}>
      <h2 id="validacion-de-la-cuenta" className="font-titular text-2xl font-black text-cancha">Cuenta por validar</h2>
      {validada ? (
        <p role="status" className="font-semibold text-botella">Cuenta validada con el documento.</p>
      ) : (
        <>
          <p className="text-sm text-grava">
            {identidad.nombres} {identidad.apellidos} aún no validó su cuenta. Si vino el titular, pídele su {documento} y
            copia lo que dice. Si vino otra persona con el código, haz el check-in igual: se valida en otra visita.
          </p>
          {abierta ? (
            <FormularioDeValidacion clienteId={titularId} identidad={identidad} alValidar={() => setValidada(true)} />
          ) : (
            <button type="button" onClick={() => setAbierta(true)} className={`${BOTON_SECUNDARIO} self-start`}>
              Validar con el documento
            </button>
          )}
        </>
      )}
    </section>
  );
}
