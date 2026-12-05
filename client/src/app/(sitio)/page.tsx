import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ArmaTuPartido } from "@/features/disponibilidad/componentes/partido/arma-tu-partido";
import { ProveedorDelPartido } from "@/features/disponibilidad/componentes/partido/contexto-del-partido";
import { PlanoDelLocal } from "@/features/disponibilidad/componentes/partido/plano-del-local";
import { ComoReservar } from "@/features/portada/componentes/como-reservar";
import { MarcadorDelLocal } from "@/features/portada/componentes/marcador-del-local";
import { PreciosDelClub } from "@/features/portada/componentes/precios-del-club";
import { Presentacion } from "@/features/portada/componentes/presentacion";
import { ResumenDeContacto } from "@/features/portada/componentes/resumen-de-contacto";
import { SeccionDeLaPortada } from "@/features/portada/componentes/seccion-de-la-portada";
import { VerMas } from "@/features/portada/componentes/ver-mas";

/** Las secciones que dependen de lo que guardó administración: cada una resume su página. */
async function SeccionesDelClub() {
  const club = await consultarElClub();
  const caracteristicas = Object.fromEntries(club.canchas.map((cancha) => [cancha.id, cancha.caracteristicas]));
  return (
    <>
      <MarcadorDelLocal club={club} />
      <SeccionDeLaPortada id="canchas" antetitulo="Nuestras canchas" titulo="El local, desde arriba." bajada="Las canchas que brillan están libres a la hora que elegiste arriba. Toca una para reservarla." oscura>
        <PlanoDelLocal caracteristicas={caracteristicas} />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="precios" antetitulo="Precios" titulo="El precio que ves es el que pagas." bajada="Precio de un turno completo por cancha, con IGV incluido." accion={<VerMas href="/precios">Calcular cuánto pone cada uno</VerMas>}>
        <PreciosDelClub tarifas={club.tarifas} horario={club.horario} adelanto={club.adelanto} />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="como-reservar" antetitulo="Antes del pitazo" titulo="Reserva en cuatro pasos." conFranjas accion={<VerMas href="/preguntas">Ver preguntas frecuentes</VerMas>}>
        <ComoReservar enFila />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="contacto" antetitulo="Contacto" titulo="Te esperamos." accion={<VerMas href="/contacto">Ver contacto</VerMas>}>
        <ResumenDeContacto horario={club.horario} local={club.local} />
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
