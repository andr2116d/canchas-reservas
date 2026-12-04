import { redirect } from "next/navigation";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { exigirPanel } from "@/compartido/sesion/sesion.servidor";
import { obtenerCuenta } from "@/compartido/cuenta/cuenta.servidor";
import { CamisetaDelJugador } from "./camiseta-del-jugador";

/** Saludo al jugador con su camiseta y su dorsal, sobre la cancha. */
export async function Bienvenida() {
  const { cookie } = await exigirPanel("JUGADOR");
  const cuenta = await obtenerCuenta(cookie);
  if (!cuenta) redirect(RUTA_DE_ACCESO);

  return (
    <EncabezadoDeSeccion
      titulo={`Hola, ${cuenta.nombres.split(" ")[0]}.`}
      descripcion="Tu próximo partido, tu crédito y lo último que jugaste."
      accion={<CamisetaDelJugador nombres={cuenta.nombres} apellidos={cuenta.apellidos} dorsal={cuenta.dorsal} />}
    />
  );
}
