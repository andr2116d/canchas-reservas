"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { CampanaDeAvisos } from "@/compartido/avisos/campana-de-avisos";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";
import type { Rol } from "../sesion/destino-de-sesion";
import { useCerrarSesion } from "../sesion/use-cerrar-sesion";
import { useVigenciaDeSesion } from "../sesion/use-vigencia-de-sesion";
import { ContadorDeReclamos } from "./contador-de-reclamos";
import { MenuDeConfiguracion } from "./menu-de-configuracion";
import { MenuDeLaCuenta } from "./menu-de-la-cuenta";
import { DESTINO_DE_LA_MARCA, esSeccionActual, NOMBRE_DEL_PANEL, SECCIONES_DE_CONFIGURACION, SECCIONES_DEL_PANEL } from "./secciones-del-panel";

function SeccionesDelRol({ rol }: { rol: Rol }) {
  const rutaActual = usePathname();
  const secciones = SECCIONES_DEL_PANEL[rol];
  const configuracion = SECCIONES_DE_CONFIGURACION[rol];

  return (
    <nav aria-label="Secciones" className="barra-de-vidrio__secciones">
      {secciones.map((seccion) => {
        const actual = esSeccionActual(seccion, secciones[0].ruta, rutaActual);
        return (
          <Link
            key={seccion.ruta}
            href={seccion.ruta}
            aria-current={actual ? "page" : undefined}
            className="barra-de-vidrio__seccion"
          >
            {seccion.texto}
            {seccion.contador === "reclamos" && <ContadorDeReclamos />}
          </Link>
        );
      })}
      {configuracion && <MenuDeConfiguracion inicio={secciones[0].ruta} secciones={configuracion} />}
    </nav>
  );
}

/** El monograma y el nombre; con secciones, enlazan al inicio del rol (o a la página principal, para el jugador). */
function MarcaDelPanel({ rol, enlazada }: { rol?: Rol; enlazada: boolean }) {
  const marca = (
    <>
      <MonogramaLaPrevia className="h-9 w-auto" />
      <span className="font-titular text-xl leading-none font-black text-papel max-sm:sr-only min-[70rem]:group-data-muchas-secciones:sr-only">La Previa</span>
    </>
  );
  if (!rol || !enlazada) return <div className="flex items-center gap-3">{marca}</div>;
  const destino = DESTINO_DE_LA_MARCA[rol];
  return (
    <Link href={destino.ruta} aria-label={`La Previa: ${destino.texto.toLowerCase()}`} title={destino.texto} className="barra-de-vidrio__marca">
      {marca}
    </Link>
  );
}

/** Con más secciones, la barra pasa a dos filas bajo 1120 px y deja solo íconos en una fila. */
const MAXIMO_DE_SECCIONES_EN_UNA_FILA = 4;

/** Reserva el alto real de la barra al navegar o saltar al contenido. */
function useEspacioParaLaBarra() {
  const referencia = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const barra = referencia.current;
    if (!barra) return;

    const estilo = document.documentElement.style;
    const espacioAnterior = estilo.scrollPaddingTop;
    const medir = () => {
      const { height } = barra.getBoundingClientRect();
      const margen = Number.parseFloat(getComputedStyle(barra).top) || 0;
      estilo.scrollPaddingTop = `${Math.ceil(height + margen)}px`;
    };
    medir();
    const cambios = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(medir);
    cambios?.observe(barra);
    return () => {
      cambios?.disconnect();
      estilo.scrollPaddingTop = espacioAnterior;
    };
  }, []);
  return referencia;
}

interface BarraDeNavegacionProps {
  rol?: Rol;
  venceEn: string;
  /** Sin secciones ni cuenta, como mientras se pide cambiar la contraseña temporal. */
  conSecciones?: boolean;
}

/**
 * Barra de vidrio de las pantallas internas: identifica el panel del rol, lleva
 * a sus secciones y, desde el menú de la cuenta, a la cuenta y a cerrar la sesión.
 */
export function BarraDeNavegacion({ rol, venceEn, conSecciones = true }: BarraDeNavegacionProps) {
  const { cerrar, cerrando, error } = useCerrarSesion();
  useVigenciaDeSesion(venceEn);
  const barra = useEspacioParaLaBarra();

  const cantidadDeElementos = rol ? SECCIONES_DEL_PANEL[rol].length + (SECCIONES_DE_CONFIGURACION[rol] ? 1 : 0) : 0;

  return (
    <header ref={barra} className="barra-de-vidrio group" data-muchas-secciones={rol && conSecciones && cantidadDeElementos > MAXIMO_DE_SECCIONES_EN_UNA_FILA ? "" : undefined}>
      <div className="barra-de-vidrio__fila">
        <div className="flex items-center gap-3">
          <MarcaDelPanel rol={rol} enlazada={conSecciones} />
          {rol && <span className="sello-del-rol">{NOMBRE_DEL_PANEL[rol]}</span>}
        </div>
        {rol && conSecciones && <SeccionesDelRol rol={rol} />}
        <div className="flex items-center gap-1">
          {rol && conSecciones ? (
            <>
              <CampanaDeAvisos rol={rol} />
              <MenuDeLaCuenta rol={rol} cerrar={cerrar} cerrando={cerrando} />
            </>
          ) : (
            <button type="button" onClick={cerrar} disabled={cerrando} className="barra-de-vidrio__salir">
              {cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert" className="px-1 pt-2 text-sm font-semibold text-[#ffd2cf]">No pudimos cerrar tu sesión. Inténtalo de nuevo.</p>}
    </header>
  );
}
