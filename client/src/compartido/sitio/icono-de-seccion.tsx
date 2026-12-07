import type { IconoDeSeccion } from "./rutas-del-sitio";

/** Trazos de cada sección, dibujados a 24 × 24 con líneas redondeadas. */
export const TRAZOS_DE_SECCION: Record<IconoDeSeccion, React.ReactNode> = {
  canchas: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M12 5v14M2.5 9.5h3v5h-3M21.5 9.5h-3v5h3" />
      <circle cx="12" cy="12" r="2.4" />
    </>
  ),
  precios: (
    <>
      <path d="M3.5 3.5h8.3l8.7 8.7a1.6 1.6 0 0 1 0 2.3l-6 6a1.6 1.6 0 0 1-2.3 0l-8.7-8.7z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  reservar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17M12 12.8v5M9.5 15.3h5" />
    </>
  ),
  preguntas: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.5v.5M12 17h.01" />
    </>
  ),
  contacto: (
    <>
      <path d="M4.5 4.5h15a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17h-1A1.5 1.5 0 0 1 3 15.5V6a1.5 1.5 0 0 1 1.5-1.5z" />
      <path d="M7.5 9h9M7.5 12.5h5.5" />
    </>
  ),
  "mi-previa": <path d="M8.5 3 3.5 5.6l1.6 4.6 2.1-.8V21h9.6V9.4l2.1.8 1.6-4.6L15.5 3c-.6 1.4-1.9 2.3-3.5 2.3S9.1 4.4 8.5 3z" />,
  ingresar: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c1.3-3.8 4.2-5.6 7.5-5.6s6.2 1.8 7.5 5.6" />
    </>
  ),
  panel: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
    </>
  ),
  "mis-reservas": (
    <>
      <rect x="4.5" y="4.5" width="15" height="16.5" rx="2.5" />
      <path d="M9 3h6v3H9zM8.5 11h7M8.5 14.5h7M8.5 18h4" />
    </>
  ),
};

/** El dibujo de una pestaña de la barra; es decorativo, porque su nombre va siempre al lado. */
export function IconoDeSeccion({ icono }: { icono: IconoDeSeccion }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="pestana-del-sitio__icono size-[1.35rem]">
      {TRAZOS_DE_SECCION[icono]}
    </svg>
  );
}
