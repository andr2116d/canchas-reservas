import Link from "next/link";
import { Suspense } from "react";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";
import { BotonDePreferencias } from "./boton-de-preferencias";
import { MediosDePago } from "@/compartido/ui/medios-de-pago";
import { InsigniaDelLibro } from "./insignia-del-libro";
import { EnlaceDePaginaCompleta } from "./enlace-de-pagina-completa";
import { PAGINAS_LEGALES, RUTA_DE_RESERVAR, SECCIONES_DEL_JUGADOR, SECCIONES_DEL_SITIO } from "./rutas-del-sitio";

const SIN_CUENTA = [
  { ruta: RUTA_DE_ACCESO, texto: "Ingresar", completa: true },
  { ruta: "/registro", texto: "Crear cuenta", completa: true },
  { ruta: RUTA_DE_ACCESO, texto: "Acceso del personal", completa: true },
];

// «Ver mi cuenta» ya está en el menú de la barra: el pie no lo repite.
const DEL_JUGADOR = SECCIONES_DEL_JUGADOR.filter((s) => s.ruta !== RUTA_DE_RESERVAR);

function Columna({ id, titulo, enlaces, children }: { id: string; titulo: string; enlaces: readonly { ruta: string; texto: string; completa?: boolean }[]; children?: React.ReactNode }) {
  return (
    <nav aria-labelledby={id}>
      <h2 id={id} className="pie-del-sitio__titulo">{titulo}</h2>
      <ul className="flex flex-col gap-2">
        {enlaces.map((enlace) => (
          <li key={enlace.texto}>
            {enlace.completa ? (
              <EnlaceDePaginaCompleta href={enlace.ruta} className="pie-del-sitio__enlace">{enlace.texto}</EnlaceDePaginaCompleta>
            ) : (
              <Link href={enlace.ruta} className="pie-del-sitio__enlace">{enlace.texto}</Link>
            )}
          </li>
        ))}
        {children}
      </ul>
    </nav>
  );
}

/** Con la cuenta de jugador, el pie lleva a lo suyo; sin ella, a ingresar o crear la cuenta. */
async function CuentaSegunLaSesion() {
  const sesion = await sesionDeLaVisita();
  return <Columna id="pie-cuenta" titulo="Tu cuenta" enlaces={sesion?.rol === "JUGADOR" ? DEL_JUGADOR : SIN_CUENTA} />;
}

/**
 * Pie de las páginas públicas: el club, la cuenta, las páginas legales, el Libro de
 * Reclamaciones y la identidad del local, que llega aparte porque se lee del server.
 */
export function PieDelSitio({ identidad }: { identidad: React.ReactNode }) {
  return (
    <footer className="pie-del-sitio">
      <div className="pie-del-sitio__columnas envoltura-del-sitio">
        <div className="flex flex-col gap-4">
          <Link href="/" className="flex w-fit items-center gap-2.5" aria-label="La Previa, inicio">
            <MonogramaLaPrevia className="h-10 w-auto" aria-hidden="true" />
            <span className="font-titular text-3xl leading-none font-black text-papel">La Previa</span>
          </Link>
          <p className="max-w-[22rem]">Canchas de fútbol 5 y 7 en Trujillo, La Libertad. Reserva en línea con el precio final a la vista.</p>
          <InsigniaDelLibro />
          <MediosDePago />
        </div>
        <Columna id="pie-club" titulo="El club" enlaces={[{ ruta: RUTA_DE_RESERVAR, texto: "Reservar" }, ...SECCIONES_DEL_SITIO]} />
        <Suspense fallback={<Columna id="pie-cuenta" titulo="Tu cuenta" enlaces={SIN_CUENTA} />}>
          <CuentaSegunLaSesion />
        </Suspense>
        <Columna id="pie-legal" titulo="Legal" enlaces={PAGINAS_LEGALES}>
          <li><BotonDePreferencias className="pie-del-sitio__enlace text-left" /></li>
        </Columna>
      </div>
      <div className="pie-del-sitio__proveedor envoltura-del-sitio">
        <address aria-label="Quién presta el servicio" className="not-italic">{identidad}</address>
        <p>© 2026 La Previa. Precios en soles, con IGV incluido.</p>
      </div>
    </footer>
  );
}
