import type { ClubPublico } from "@/compartido/club/servicios/club";
import { enTiempo } from "../../utilidades/momentos-del-partido";
import { Pregunta } from "./pregunta";

/** El día del partido: cuándo llegar, el saldo, el cambio de cancha y jugar de noche. */
export function PreguntasDelPartido({ llegada }: Pick<ClubPublico, "llegada">) {
  return (
    <>
      <Pregunta titulo="¿A qué hora llego?">
        <p>Haces el check-in en recepción desde {enTiempo(llegada.minutosAntes)} antes hasta {enTiempo(llegada.minutosDespues)} después del inicio de tu turno. Si reservaste varios turnos seguidos, la tolerancia llega hasta {enTiempo(llegada.minutosDespues)} después del inicio del último turno, aunque las horas que ya pasaron se cobran igual. Muestra tu reserva y, si queda saldo, lo pagas ahí.</p>
      </Pregunta>
      <Pregunta titulo="¿Podemos quedarnos otro turno?">
        <p>Si el turno siguiente sigue libre en la misma cancha, acérquense a recepción para pagarlo y agregarlo a su reserva. Si ya empezó, pueden solicitarlo hasta {enTiempo(llegada.minutosDespues)} después del inicio. Se cobra la tarifa completa del turno y conserva su hora de salida. Por ejemplo, si a las 08:01 agregan el turno de 08:00 a 09:00 por S/ 80.00, pagan S/ 80.00 y la cancha se entrega a las 09:00.</p>
      </Pregunta>
      <Pregunta titulo="¿Pueden cambiarme de cancha?">
        <p>Solo si tu cancha tiene una falla: recepción te pasa a otra del mismo tamaño, el mismo día y a la misma hora. El precio y lo que pagaste no cambian, y lo ves en tu reserva.</p>
      </Pregunta>
      <Pregunta titulo="¿Puedo jugar de noche en cualquier cancha?">
        <p>Solo en las que tienen luz. Una cancha sin luz se reserva de día, antes de la hora de noche; su ficha lo dice.</p>
      </Pregunta>
    </>
  );
}

/** Material que presta el local, el turno que cruza la noche y el turno corto del cierre. */
export function PreguntasDeCanchasYMaterial({ adicionales }: Pick<ClubPublico, "adicionales">) {
  return (
    <>
      <Pregunta titulo="¿Prestan pelota y chalecos?">
        {adicionales.length === 0 ? (
          <p>Pregunta en recepción qué material hay disponible.</p>
        ) : (
          <>
            <p>Sí. Avísalo al reservar y recepción lo tendrá listo. No se alquila: solo se cobra si se pierde o se rompe, por unidad.</p>
            <ul className="flex flex-col gap-1">{adicionales.map((a) => <li key={a.nombre}><strong className="text-tinta">{a.nombre}</strong>: S/ {a.precio}{a.descripcion ? ` (${a.descripcion})` : ""}</li>)}</ul>
          </>
        )}
      </Pregunta>
      <Pregunta titulo="¿Cuánto cuesta un turno que empieza de día y termina de noche?">
        <p>Cada parte vale la tarifa de su franja, en proporción a lo que dura. Por ejemplo, la mitad de día y la mitad de noche pagan la mitad de cada precio.</p>
      </Pregunta>
      <Pregunta titulo="¿Qué es un turno corto?">
        <p>Al cierre, si el rato que queda no alcanza para un turno completo, el local puede ofrecerlo como turno corto y se cobra en proporción a lo que dura.</p>
      </Pregunta>
    </>
  );
}
