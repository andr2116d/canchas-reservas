import { CargarPaginaCompleta } from "@/compartido/sitio/cargar-pagina-completa";

/** Sin una página del sitio detrás (se llegó a la ventana desde fuera), se carga la página completa. */
export default function SinPaginaDelSitio() {
  return <CargarPaginaCompleta />;
}
