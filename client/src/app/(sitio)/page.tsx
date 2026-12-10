import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { sesionDeLaVisita } from "@/compartido/sesion/sesion.servidor";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { ArmaTuPartido } from "@/features/disponibilidad/componentes/partido/arma-tu-partido";
import { ProveedorDelPartido } from "@/features/disponibilidad/componentes/partido/contexto-del-partido";
import { PlanoDelLocal } from "@/features/disponibilidad/componentes/plano/plano-del-local";
import { LineaDelPartido } from "@/features/portada/componentes/linea-del-partido";
import { MarcadorDelLocal } from "@/features/portada/componentes/marcador-del-local";
import { PreciosDelClub } from "@/features/portada/componentes/precios-del-club";
import { Presentacion } from "@/features/portada/componentes/presentacion";
import { ResumenDeContacto } from "@/features/portada/componentes/resumen-de-contacto";
import { EncabezadoDeLaPortada, SeccionDeLaPortada } from "@/features/portada/componentes/seccion-de-la-portada";
import { VerMas } from "@/features/portada/componentes/ver-mas";
import { tituloDePrecios } from "@/features/portada/utilidades/cuenta-del-turno";

/** Las secciones que dependen de lo que guardó administración: cada una resume su página. */
async function SeccionesDelClub() {
  const [club, sesion] = await Promise.all([consultarElClub(), sesionDeLaVisita()]);
  return (
    <>
      <MarcadorDelLocal club={club} />
      <section id="canchas" aria-labelledby="canchas-titulo" className="seccion-del-local">
        <PlanoDelLocal
          canchas={club.canchas}
          conSesionDeJugador={sesion?.rol === "JUGADOR"}
          encabezado={<EncabezadoDeLaPortada id="canchas" antetitulo="Nuestras canchas" titulo="El local, desde arriba." bajada="Las libres se ven en verde vivo. Toca cualquier cancha para ver cuándo está libre y reservarla." oscura />}
        />
      </section>
      <SeccionDeLaPortada id="precios" antetitulo="Precios" titulo={tituloDePrecios(club.tarifas)} bajada="Toca un precio y di cuántos juegan: te decimos cuánto pone cada uno." accion={<VerMas href="/precios">Ver precios, cancelación y material que prestamos</VerMas>}>
        <PreciosDelClub tarifas={club.tarifas} horario={club.horario} />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="como-reservar" antetitulo="Cómo reservar" titulo="De la reserva al pitazo." bajada="Lo que pasa desde que eliges la cancha hasta que empieza el partido, con los tiempos que rigen hoy." oscura accion={<VerMas href="/preguntas">Ver todas las preguntas</VerMas>}>
        <LineaDelPartido club={club} />
      </SeccionDeLaPortada>
      <SeccionDeLaPortada id="contacto" antetitulo="Contacto" titulo="Te esperamos." accion={<VerMas href="/contacto">Ver todos los datos de contacto</VerMas>}>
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
