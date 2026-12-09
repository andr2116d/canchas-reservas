import type { ClubPublico } from "@/compartido/club/servicios/club";
import { enTiempo } from "../../utilidades/momentos-del-partido";
import { Pregunta } from "./pregunta";

/** Ver turnos, quién reserva, cuánto se retiene el turno y qué pasa si el plazo vence. */
export function PreguntasDeReservar({ minutosParaPagar }: Pick<ClubPublico, "minutosParaPagar">) {
  const plazo = enTiempo(minutosParaPagar);
  return (
    <>
      <Pregunta titulo="¿Necesito una cuenta para ver los turnos?">
        <p>No. Cualquiera ve los turnos libres de hoy y de los próximos 30 días, con su precio final. La cuenta se pide para reservar y pagar.</p>
      </Pregunta>
      <Pregunta titulo="¿Quién puede reservar?">
        <p>La persona que reserva y paga, con 18 años cumplidos. Se registra con su DNI o carné de extranjería. Tu equipo puede ser de cualquier edad.</p>
      </Pregunta>
      <Pregunta titulo="¿Cuánto tiempo tengo para pagar?">
        <p>Al separar el turno tienes {plazo} para pagar el adelanto o el total, o hasta que empiece el turno si es antes. Mientras tanto, nadie más puede separarlo.</p>
      </Pregunta>
      <Pregunta titulo="¿Cuántas reservas puedo tener por pagar a la vez?">
        <p>Hasta 2. Las que ya vencieron no cuentan.</p>
      </Pregunta>
      <Pregunta titulo="¿Qué pasa si se acaba el plazo sin pagar?">
        <p>La reserva vence sola y el turno vuelve a quedar libre. Lo que pagaste con tarjeta o Yape se devuelve solo, a cada medio.</p>
        <p>Si elegiste pagar el total y ya cubriste el adelanto, la reserva queda confirmada y lo que falta lo pagas en el local.</p>
      </Pregunta>
      <Pregunta titulo="¿El precio puede cambiar mientras reservo?">
        <p>Si la tarifa o el adelanto cambian antes de que confirmes, te mostramos los montos nuevos y no se separa nada sin que los veas. Una reserva hecha guarda su precio: un cambio de tarifa no la toca.</p>
      </Pregunta>
    </>
  );
}
