import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { destinoDeSesion, type EstadoDeSesion, RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { AccionesDelJugador } from "./acciones-del-jugador";
import { BotonDeReservar } from "./boton-de-reservar";
import { EnlaceDePaginaCompleta } from "./enlace-de-pagina-completa";
import { IconoDeSeccion } from "./icono-de-seccion";
import { MenuDelSitio } from "./menu-del-sitio";
import { SECCIONES_DEL_JUGADOR, SECCIONES_DEL_SITIO, SECCIONES_SIN_CUENTA } from "./rutas-del-sitio";

/** Lo de la derecha de la barra; en el celular, las últimas pestañas (cuántas, para que midan igual). */
function Acceso({ pestanas, children }: { pestanas: number; children: ReactNode }) {
  return (
    <div className="barra-del-sitio__acceso" style={{ "--pestanas": pestanas } as CSSProperties}>
      {children}
    </div>
  );
}

/** Sin sesión, ingresar y el botón de reservar; el personal vuelve a su panel desde aquí. */
function AccesoSinCuentaDeJugador({ sesion }: { sesion?: EstadoDeSesion }) {
  if (sesion) {
    return (
      // El nombre es el mismo en todos los tamaños; en la pestaña del celular se lee «Mi panel».
      <Link href={destinoDeSesion(sesion)} aria-label="Ir a mi panel" className="boton-del-sitio boton-del-sitio--capitan pestana-del-sitio">
        <IconoDeSeccion icono="panel" />
        <span className="solo-en-pantalla-ancha">Ir a mi panel</span>
        <span className="solo-en-la-pestana">Mi panel</span>
      </Link>
    );
  }
  return (
    <>
      <EnlaceDePaginaCompleta href={RUTA_DE_ACCESO} className="boton-del-sitio boton-del-sitio--vidrio pestana-del-sitio">
        <IconoDeSeccion icono="ingresar" />
        Ingresar
      </EnlaceDePaginaCompleta>
      <BotonDeReservar />
    </>
  );
}

/**
 * Las secciones y el acceso de la barra según quién visita. El jugador ve sus secciones, sus avisos
 * y su cuenta en todas las páginas, porque su cuenta es parte de la misma web. Reservar es el botón
 * destacado de la barra en pantallas anchas y la pestaña del centro en el celular.
 */
export async function MenuYAccesoSegunLaSesion() {
  const sesion = await sesionDeLaVisita();
  if (sesion?.rol === "JUGADOR") {
    return (
      <>
        <MenuDelSitio secciones={SECCIONES_DEL_JUGADOR} />
        <Acceso pestanas={2}>
          <BotonDeReservar />
          <AccionesDelJugador venceEn={sesion.venceEn} />
        </Acceso>
      </>
    );
  }
  return (
    <>
      <MenuDelSitio secciones={sesion ? SECCIONES_DEL_SITIO : SECCIONES_SIN_CUENTA} />
      <Acceso pestanas={1}>
        <AccesoSinCuentaDeJugador sesion={sesion} />
      </Acceso>
    </>
  );
}
