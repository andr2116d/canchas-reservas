import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { CajaDeRecepcion } from "@/features/caja/componentes/caja-de-recepcion";

export const metadata = { title: "Mi caja · La Previa" };

export default function PaginaDeCaja() {
  return (
    <>
      <EncabezadoDeSeccion titulo="Mi caja" descripcion="Concilia los cobros y devoluciones antes de cerrar tu caja." />
      <CajaDeRecepcion />
    </>
  );
}
