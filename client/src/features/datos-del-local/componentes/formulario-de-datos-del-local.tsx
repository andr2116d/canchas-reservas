"use client";

import { CampoDeSeleccion } from "@/compartido/formulario/campo-de-seleccion";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { digitosHasta } from "@/compartido/formulario/filtros-de-entrada";
import { FormularioDeAjuste } from "@/compartido/formulario/formulario-de-ajuste";
import { TarjetaDeRegla } from "@/compartido/ui/tarjeta-de-regla";
import { VigenciaDeVersion } from "@/compartido/ui/vigencia-de-version";
import { useDatosDelLocal } from "../hooks/use-datos-del-local";
import type { VersionDelLocal } from "../servicios/datos-del-local";
import { DISTRITOS_DE_TRUJILLO } from "../utilidades/distritos";
import { filtrarDireccion, filtrarRazonSocial } from "../utilidades/texto-del-local";
import { HorarioDeOficinaDelLocal } from "./horario-de-oficina-del-local";
import { TelefonosDelLocal } from "./telefonos-del-local";
import { VistaPreviaDelLocal } from "./vista-previa-del-local";

const SIN_GUARDAR = "Sin guardar: la web muestra «se configura en administración» en su lugar.";

/** Razón social, RUC, dirección, teléfonos y correo del local, con cómo se verán en la web. */
export function FormularioDeDatosDelLocal({ vigente }: { vigente: VersionDelLocal | null }) {
  const { formulario, enviar, errorGeneral } = useDatosDelLocal(vigente);

  return (
    <TarjetaDeRegla id="datos-del-local" titulo="Identidad del local" descripcion="Se muestran en la página principal, en el pie, en las páginas legales y en cada hoja del Libro de Reclamaciones.">
      <FormularioDeAjuste formulario={formulario} enviar={enviar} textoDelBoton="Guardar datos del local" errorGeneral={errorGeneral} vigencia={<VigenciaDeVersion vigente={vigente} sinVersion={SIN_GUARDAR} falta={false} categoria="DATOS_DEL_LOCAL" />}>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <CampoDeTexto nombre="razonSocial" id="local-razon-social" etiqueta="Razón social" ayuda="Como figura en SUNAT." autoComplete="organization" maxLength={150} filtrarEntrada={filtrarRazonSocial} />
              <CampoDeTexto nombre="ruc" id="local-ruc" etiqueta="RUC" ayuda="11 dígitos." inputMode="numeric" autoComplete="off" filtrarEntrada={digitosHasta(11)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <CampoDeTexto nombre="direccion" id="local-direccion" etiqueta="Dirección" ayuda="Calle y número del local." autoComplete="street-address" maxLength={150} filtrarEntrada={filtrarDireccion} />
              <CampoDeSeleccion nombre="distrito" id="local-distrito" etiqueta="Distrito" indicacion="Elige el distrito" opciones={DISTRITOS_DE_TRUJILLO} />
            </div>
            <TelefonosDelLocal />
            <div className="sm:max-w-sm">
              <CampoDeTexto nombre="correo" id="local-correo" etiqueta="Correo" ayuda="Para consultas y reclamos." type="email" autoComplete="email" maxLength={254} />
            </div>
            <HorarioDeOficinaDelLocal />
          </div>
          <VistaPreviaDelLocal />
        </div>
      </FormularioDeAjuste>
    </TarjetaDeRegla>
  );
}
