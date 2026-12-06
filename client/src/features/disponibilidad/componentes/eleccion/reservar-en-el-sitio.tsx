import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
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
  return <ElegirTurno contexto={contextoDeLaVisita(sesion)} inicial={leerEleccionDeLaDireccion(soloTextos(valores))} caracteristicas={caracteristicas} />;
}

/** Página pública para elegir un turno: cualquiera mira; para reservar se entra con la cuenta. */
export function ReservarEnElSitio({ parametros }: { parametros: Parametros }) {
  return (
    <>
      <header className="cabecera-de-cancha">
        <div className="envoltura-del-sitio flex flex-col gap-3 pt-(--espacio-de-la-marca) pb-24 md:pt-28">
          <h1 className="font-titular text-[clamp(3rem,8vw,5rem)] leading-[0.9] font-black text-balance text-papel">¿Cuándo juegan?</h1>
          <p className="max-w-xl text-lg text-tiza/85">Elige el día y la hora. Te sugerimos una cancha libre y, si prefieres otra, la cambias.</p>
        </div>
      </header>
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando turnos…" />}>
          <EleccionDeLaVisita parametros={parametros} />
        </Suspense>
      </div>
    </>
  );
}
