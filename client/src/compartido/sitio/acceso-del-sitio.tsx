import Link from "next/link";
import { destinoDeSesion, type EstadoDeSesion, RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { AccionesDelJugador } from "./acciones-del-jugador";
import { BotonDeReservar } from "./boton-de-reservar";
import { EnlaceDePaginaCompleta } from "./enlace-de-pagina-completa";
import { MenuDelSitio } from "./menu-del-sitio";
import { SECCIONES_DEL_JUGADOR, SECCIONES_DEL_SITIO, SECCIONES_SIN_CUENTA } from "./rutas-del-sitio";

/** Sin sesión, ingresar y el botón de reservar; el personal vuelve a su panel desde aquí. */
function AccesoSinCuentaDeJugador({ sesion }: { sesion?: EstadoDeSesion }) {
  if (sesion) return <Link href={destinoDeSesion(sesion)} className="boton-del-sitio boton-del-sitio--capitan">Ir a mi panel</Link>;
  return (
    <>
      <EnlaceDePaginaCompleta href={RUTA_DE_ACCESO} className="boton-del-sitio boton-del-sitio--vidrio">Ingresar</EnlaceDePaginaCompleta>
      <BotonDeReservar />
    </>
  );
}

/**
 * Las secciones y el acceso de la barra según quién visita. El jugador ve sus secciones, sus avisos
 * y su cuenta en todas las páginas, porque su cuenta es parte de la misma web. Reservar es el botón
 * destacado de la barra en pantallas anchas y el centro de las secciones en el celular.
 */
export async function MenuYAccesoSegunLaSesion() {
  const sesion = await sesionDeLaVisita();
  if (sesion?.rol === "JUGADOR") {
    return (
      <>
        <MenuDelSitio secciones={SECCIONES_DEL_JUGADOR} />
        <div className="flex items-center gap-1.5">
          <BotonDeReservar />
          <AccionesDelJugador venceEn={sesion.venceEn} />
        </div>
      </>
    );
  }
  return (
    <>
      <MenuDelSitio secciones={sesion ? SECCIONES_DEL_SITIO : SECCIONES_SIN_CUENTA} />
      <div className="flex items-center gap-1.5">
        <AccesoSinCuentaDeJugador sesion={sesion} />
      </div>
    </>
  );
}
