import { TRAZOS_DE_SECCION } from "@/compartido/sitio/icono-de-seccion";

/** Trazos del registro, dibujados a 24 × 24 con líneas redondeadas; los de la barra se reusan. */
const TRAZOS = {
  titular: TRAZOS_DE_SECCION.ingresar,
  documento: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.2" />
      <circle cx="8.5" cy="11" r="2.2" />
      <path d="M5.5 16c.6-1.5 1.6-2.2 3-2.2s2.4.7 3 2.2M14.5 10h4M14.5 13.5h3" />
    </>
  ),
  precio: TRAZOS_DE_SECCION.precios,
  reloj: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  balon: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m12 8.2 3.2 2.3-1.2 3.8h-4l-1.2-3.8zM12 3.5v4.7M15.2 10.5l4.4-1.4M14 14.3l2.7 3.8M10 14.3l-2.7 3.8M8.8 10.5 4.4 9.1" />
    </>
  ),
  escudo: <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6z M9 12l2.2 2.2L15.5 10" />,
  candado: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
      <path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7M12 14.5v2.5" />
    </>
  ),
  decides: <path d="M5 12.5 9.5 17 19 7.5" />,
  reglamento: (
    <>
      <rect x="4.5" y="3.5" width="15" height="17" rx="2.2" />
      <path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" />
    </>
  ),
} as const;

export type NombreDelTrazo = keyof typeof TRAZOS;

/** Un dibujo decorativo: lo que dice va siempre escrito al lado. */
export function TrazoDelRegistro({ nombre, className = "size-5" }: { nombre: NombreDelTrazo; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {TRAZOS[nombre]}
    </svg>
  );
}
