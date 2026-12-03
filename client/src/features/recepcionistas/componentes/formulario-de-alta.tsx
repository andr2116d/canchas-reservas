"use client";

import Link from "next/link";
import { FormProvider } from "react-hook-form";
import { RUTA_DEL_AVISO_DEL_PERSONAL } from "@/features/legal/ruta-del-aviso-del-personal";
import { useAltaDeRecepcionista } from "../hooks/use-alta-de-recepcionista";
import { AvisoDeReactivacion } from "./aviso-de-reactivacion";
import { CampoDeContrasenaTemporal } from "./campo-de-contrasena-temporal";
import { CamposDeRecepcionista } from "./campos-de-recepcionista";
import { CredencialesEntregables } from "./credenciales-entregables";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { CamposHastaActivar } from "@/compartido/formulario/campos-hasta-activar";

/** Formulario del administrador para crear la cuenta de una recepcionista. */
export function FormularioDeAlta({ dominio }: { dominio: string }) {
  const alta = useAltaDeRecepcionista();
  const { isSubmitting } = alta.formulario.formState;

  if (alta.creada) {
    return (
      <CredencialesEntregables
        id={alta.creada.id}
        correo={`${alta.creada.usuarioDeCorreo}@${dominio}`}
        contrasena={alta.creada.contrasena}
        alCrearOtra={alta.crearOtra}
      />
    );
  }

  return (
    <FormProvider {...alta.formulario}>
      <form noValidate onSubmit={alta.enviar} className={TARJETA}>
        <CamposHastaActivar className="flex flex-col gap-6">
          <CamposDeRecepcionista dominio={dominio} />
          <CampoDeContrasenaTemporal />
          <ErrorGeneral mensaje={alta.errorGeneral} />
          {alta.reactivacion.reactivable && (
            <AvisoDeReactivacion
              nombres={alta.reactivacion.reactivable.nombres}
              reactivando={alta.reactivacion.reactivando}
              alReactivar={alta.reactivacion.reactivar}
              alCancelar={alta.reactivacion.cancelar}
            />
          )}
          <p className="text-sm text-grava">
            Antes de entregarle su cuenta, dale a leer el{" "}
            <Link href={RUTA_DEL_AVISO_DEL_PERSONAL} target="_blank" className="font-bold text-botella underline underline-offset-4">
              aviso de privacidad del personal
            </Link>
            .
          </p>
          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={`${BOTON_PRINCIPAL} self-start`}>
            <TextoDeEnvio enviando={isSubmitting} texto="Crear cuenta" textoAlEnviar="Creando cuenta…" />
          </button>
        </CamposHastaActivar>
      </form>
    </FormProvider>
  );
}
