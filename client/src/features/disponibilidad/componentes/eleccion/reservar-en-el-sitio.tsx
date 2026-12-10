import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import { FondoDelPartido } from "@/compartido/sitio/fondo-del-partido";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { contextoDeLaVisita } from "../../utilidades/contexto-de-la-visita";
import { leerEleccionDeLaDireccion } from "../../utilidades/eleccion-de-la-direccion";
import { ElegirTurno } from "./elegir-turno";

type Parametros = Promise<Record<string, string | string[] | undefined>>;

/** Solo los valores de texto de la dirección: un parámetro repetido se ignora. */
function soloTextos(valores: Record<string, string | string[] | undefined>): URLSearchParams {
  return new URLSearchParams(Object.entries(valores).filter((par): par is [string, string] => typeof par[1] === "string"));
}

/** La elección con lo que trae la dirección, los detalles de cada cancha y quién mira. */
async function EleccionDeLaVisita({ parametros }: { parametros: Parametros }) {
  const [club, sesion, valores] = await Promise.all([consultarElClub(), sesionDeLaVisita(), parametros]);
  const caracteristicas = Object.fromEntries(club.canchas.map((cancha) => [cancha.id, cancha.caracteristicas]));
  const inicial = leerEleccionDeLaDireccion(soloTextos(valores));
  return <ElegirTurno key={direccionDeLaEleccion(inicial)} contexto={contextoDeLaVisita(sesion)} inicial={inicial} caracteristicas={caracteristicas} />;
}

/** Página pública para elegir un turno, de noche de estadio: cualquiera mira; para reservar se entra con la cuenta. */
export function ReservarEnElSitio({ parametros }: { parametros: Parametros }) {
  return (
    <div className="pagina-de-la-reserva pagina-de-la-reserva--entrada">
      <FondoDelPartido />
      <EncabezadoDeLaReserva paso={1} titulo="¿Cuándo juegan?" volver={{ href: "/", texto: "Volver al inicio" }} />
      <div className="envoltura-del-sitio pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando turnos…" />}>
          <EleccionDeLaVisita parametros={parametros} />
        </Suspense>
      </div>
    </div>
  );
}
