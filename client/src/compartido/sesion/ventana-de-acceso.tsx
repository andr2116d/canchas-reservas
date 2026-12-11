"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useRef } from "react";
import { VentanaDeRuta } from "@/compartido/ui/ventana-de-ruta";
import { RUTA_DE_ACCESO } from "./destino-de-sesion";

const RUTA_DE_REGISTRO = "/registro";

/** Dentro de la ventana, pasar entre ingresar y crear la cuenta cambia la vista en vez de navegar. */
const CambioDeVista = createContext<((destino: string) => void) | null>(null);

/** Cómo cambiar de vista si el enlace está dentro de la ventana de acceso y lleva a la otra vista. */
export function useCambioDeVista(destino: string): ((destino: string) => void) | null {
  const cambiar = useContext(CambioDeVista);
  const ruta = destino.split("?")[0];
  return ruta === RUTA_DE_ACCESO || ruta === RUTA_DE_REGISTRO ? cambiar : null;
}

/**
 * Una sola ventana para ingresar y crear la cuenta sobre la página. Next vuelve a pedir la página
 * de detrás en cada navegación hacia una ruta interceptada y, si dos seguidas no le cuadran, recarga
 * todo: por eso el cambio de vista solo reemplaza la dirección, y la vista sale de la dirección.
 */
export function VentanaDeAcceso({ ingreso, registro, children }: { ingreso: ReactNode; registro: ReactNode; children?: ReactNode }) {
  const enElRegistro = usePathname() === RUTA_DE_REGISTRO;
  const etiqueta = enElRegistro ? "Crea tu cuenta de jugador" : "Inicia sesión";
  const vista = useVistaQueEmpiezaArriba(enElRegistro);
  // El mismo diálogo cambia de contenido: sacarlo de la página lo cerraría y volvería atrás.
  return (
    <CambioDeVista value={reemplazarDireccion}>
      <VentanaDeRuta etiqueta={etiqueta}>
        {children}
        <div ref={vista} role="group" aria-label={etiqueta} tabIndex={-1} className="h-full outline-none">
          {enElRegistro ? registro : ingreso}
        </div>
      </VentanaDeRuta>
    </CambioDeVista>
  );
}

/** Al cambiar de vista, la tarjeta vuelve arriba y el foco pasa a la vista nueva, como al abrirla. */
function useVistaQueEmpiezaArriba(enElRegistro: boolean) {
  const vista = useRef<HTMLDivElement>(null);
  const anterior = useRef(enElRegistro);
  useEffect(() => {
    if (anterior.current === enElRegistro) return;
    anterior.current = enElRegistro;
    const elemento = vista.current;
    if (!elemento) return;
    if (elemento.parentElement) elemento.parentElement.scrollTop = 0;
    elemento.focus();
  }, [enElRegistro]);
  return vista;
}

/** Next integra `replaceState` con su enrutador: actualiza `usePathname` sin pedir nada al server. */
function reemplazarDireccion(destino: string) {
  window.history.replaceState(null, "", destino);
}
