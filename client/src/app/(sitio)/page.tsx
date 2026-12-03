import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ArmaTuPartido } from "@/features/disponibilidad/componentes/partido/arma-tu-partido";
import { ProveedorDelPartido } from "@/features/disponibilidad/componentes/partido/contexto-del-partido";
import { PlanoDelLocal } from "@/features/disponibilidad/componentes/partido/plano-del-local";
import { ComoReservar } from "@/features/portada/componentes/como-reservar";
import { ContactoDelClub } from "@/features/portada/componentes/contacto-del-club";
import { PreciosDelClub } from "@/features/portada/componentes/precios-del-club";
import { PreguntasFrecuentes } from "@/features/portada/componentes/preguntas-frecuentes";
import { Presentacion } from "@/features/portada/componentes/presentacion";
import { Promesas } from "@/features/portada/componentes/promesas";
import { SeccionDeLaPortada } from "@/features/portada/componentes/seccion-de-la-portada";

/** Las secciones que dependen de lo que guardó administración. */
async function SeccionesDelClub() {
  const club = await consultarElClub();
  const caracteristicas = Object.fromEntries(club.canchas.map((cancha) => [cancha.id, cancha.caracteristicas]));
  return (
    <>
      <Promesas adelanto={club.adelanto} />
      <SeccionDeLaPortada id="canchas" antetitulo="Nuestras canchas" titulo="El local, desde arriba." bajada="Las canchas que brillan están libres a la hora que elegiste arriba. Toca una para reservarla." oscura>
        <PlanoDelLocal caracteristicas={caracteristicas} />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="precios" antetitulo="Precios" titulo="El precio que ves es el que pagas." bajada="Precio de un turno completo por cancha, con IGV incluido. Divídelo entre tu equipo.">
        <PreciosDelClub tarifas={club.tarifas} horario={club.horario} adelanto={club.adelanto} />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="preguntas" antetitulo="Antes del pitazo" titulo="Cómo reservar y lo que se pregunta." conFranjas>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ComoReservar />
          <PreguntasFrecuentes cancelacion={club.cancelacion} adicionales={club.adicionales} />
        </div>
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="contacto" antetitulo="Contacto" titulo="Te esperamos.">
        <ContactoDelClub horario={club.horario} local={club.local} />
      </SeccionDeLaPortada>
    </>
  );
}

/** Portada pública: arma el partido sobre la foto, mira el local en vivo y reserva sin iniciar sesión para mirar. */
export default function Inicio() {
  return (
    <ProveedorDelPartido>
      <Presentacion panel={<ArmaTuPartido />} />
      <Suspense fallback={<CargaDeContenido texto="Cargando La Previa…" />}>
        <SeccionesDelClub />
      </Suspense>
    </ProveedorDelPartido>
  );
}
