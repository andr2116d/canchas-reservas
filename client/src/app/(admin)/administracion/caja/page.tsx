import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CajaDeAdministracion } from "@/features/caja/componentes/caja-de-administracion";

export const metadata = { title: "Caja · La Previa" };

export default function PaginaDeCierres() {
  return (
    <>
      <EncabezadoDeSeccion
        titulo="Caja"
        descripcion="Consulta los cierres, revisa los abonos con Yape o Plin y resuelve devoluciones o comprobantes con problemas."
      />
      <CajaDeAdministracion />
    </>
  );
}
