import type { Metadata } from "next";
import { Suspense } from "react";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { FormularioDeDatosDelLocal } from "@/features/datos-del-local/componentes/formulario-de-datos-del-local";
import { consultarDatosDelLocal } from "@/features/datos-del-local/servicios/datos-del-local.servidor";

export const metadata: Metadata = { title: "Datos del local · La Previa" };

async function DatosDelLocalCargados() {
  const { vigente } = await consultarDatosDelLocal();
  return <FormularioDeDatosDelLocal vigente={vigente} />;
}

export default function PaginaDeDatosDelLocal() {
  return (
    <>
      <EncabezadoDeSeccion titulo="Datos del local" descripcion="Con qué datos se identifica La Previa ante el público. Se llenan una vez; si cambian, rigen para lo que se registre después." />
      <Suspense fallback={<CargaDeContenido texto="Cargando los datos del local…" />}>
        <DatosDelLocalCargados />
      </Suspense>
    </>
  );
}
