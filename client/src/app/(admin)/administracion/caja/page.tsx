import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CajaDeAdministracion } from "@/features/caja/componentes/caja-de-administracion";

export const metadata = { title: "Cierres de caja · La Previa" };

export default function PaginaDeCierres() {
  return (
    <>
      <EncabezadoDeSeccion titulo="Cierres de caja" descripcion="Consulta los cierres y autoriza su corrección cuando haga falta." />
      <CajaDeAdministracion />
    </>
  );
}
