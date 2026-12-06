"use client";

import { CampanaDeAvisos } from "@/compartido/avisos/campana-de-avisos";
import { MenuDeLaCuenta } from "@/compartido/marco/menu-de-la-cuenta";
import { useCerrarSesion } from "@/compartido/sesion/use-cerrar-sesion";
import { useVigenciaDeSesion } from "@/compartido/sesion/use-vigencia-de-sesion";

// Al salir, el jugador vuelve a la página principal: su cuenta es parte de la misma web.
const SALIDA_DEL_JUGADOR = "/";

/**
 * Con la cuenta de jugador, la barra del sitio da sus avisos y su cuenta, igual en la
 * página principal que en sus reservas: es la misma web. Vigila que la sesión siga vigente.
 */
export function AccionesDelJugador({ venceEn }: { venceEn: string }) {
  const { cerrar, cerrando, error } = useCerrarSesion(SALIDA_DEL_JUGADOR);
  useVigenciaDeSesion(venceEn, SALIDA_DEL_JUGADOR);
  return (
    <div className="acciones-del-jugador relative flex items-center gap-1">
      <CampanaDeAvisos rol="JUGADOR" />
      <MenuDeLaCuenta rol="JUGADOR" cerrar={cerrar} cerrando={cerrando} />
      {error && (
        <p role="alert" className="absolute top-full right-0 mt-3 w-max max-w-[16rem] rounded-xl bg-error-fondo px-3 py-2 text-sm font-semibold text-error shadow-md">
          No pudimos cerrar tu sesión. Inténtalo de nuevo.
        </p>
      )}
    </div>
  );
}
