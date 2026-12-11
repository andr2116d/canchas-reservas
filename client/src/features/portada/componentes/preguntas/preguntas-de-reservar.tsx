import type { ClubPublico } from "@/compartido/club/servicios/club";
import { enTiempo } from "../../utilidades/momentos-del-partido";
import { Pregunta } from "./pregunta";

/** Ver turnos, reservar con o sin cuenta, varios turnos seguidos, plazo para pagar y precio garantizado. */
export function PreguntasDeReservar({ minutosParaPagar, turnosPorReserva = 4 }: Pick<ClubPublico, "minutosParaPagar"> & { turnosPorReserva?: number }) {
  const plazo = enTiempo(minutosParaPagar);
  return (
    <>
      <Pregunta titulo="¿Necesito una cuenta para reservar?">
        <p>No. Cualquiera ve los turnos libres de hoy y de los próximos 30 días con su precio final. Puedes reservar y pagar con una cuenta o sin crear cuenta verificando tu correo personal: recibirás un enlace privado para pagar, descargar tu comprobante o cancelar.</p>
      </Pregunta>
      <Pregunta titulo="¿Quién puede reservar?">
        <p>La persona que reserva y paga, con 18 años cumplidos. Con cuenta se registra con DNI o carné de extranjería; sin cuenta solo pedimos tu documento si eliges boleta a tu nombre o supera S/ 700.00. Tu equipo puede ser de cualquier edad.</p>
      </Pregunta>
      <Pregunta titulo="¿Puedo reservar varios turnos seguidos?">
        <p>Sí. En la web puedes juntar {turnosPorReserva === 1 ? "1 turno" : `hasta ${turnosPorReserva} turnos seguidos`} en la misma cancha dentro de una sola reserva, con un solo pago y adelanto (recepción puede reservar más horas hasta el cierre).</p>
      </Pregunta>
      <Pregunta titulo="¿Cuánto tiempo tengo para pagar?">
        <p>Al separar el turno tienes {plazo} para pagar el adelanto o el total, o hasta que empiece el turno si es antes. Mientras tanto, nadie más puede separarlo.</p>
      </Pregunta>
      <Pregunta titulo="¿Cuántas reservas puedo tener por pagar a la vez?">
        <p>Hasta 2 reservas por pagar a la vez, sin pasar de {turnosPorReserva} {turnosPorReserva === 1 ? "turno" : "turnos"} sin pagar en total. Las que ya pagaste o vencieron no cuentan.</p>
      </Pregunta>
      <Pregunta titulo="¿Qué pasa si se acaba el plazo sin pagar?">
        <p>La reserva vence sola y los turnos vuelven a quedar libres. Lo que pagaste con tarjeta o Yape se devuelve solo, a cada medio.</p>
        <p>Si elegiste pagar el total y ya cubriste el adelanto, la reserva queda confirmada y lo que falta lo pagas en el local.</p>
      </Pregunta>
      <Pregunta titulo="¿El precio puede cambiar mientras reservo?">
        <p>Si la tarifa o el adelanto cambian antes de que confirmes, te mostramos los montos nuevos y no se separa nada sin que los veas. Una reserva hecha guarda su precio: un cambio de tarifa no la toca.</p>
      </Pregunta>
    </>
  );
}
