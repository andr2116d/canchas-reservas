import type { ClubPublico } from "@/compartido/club/servicios/club";
import { reglaEnPalabras } from "@/compartido/club/utilidades/regla-en-palabras";
import type { ApartadoLegal } from "../componentes/documento-legal";
import { DatoPendiente } from "../componentes/dato-pendiente";

export const VIGENCIA_DE_LAS_CANCELACIONES = "4 de diciembre de 2026";

/** La regla vigente con un ejemplo: por cada S/ 100 de adelanto, el porcentaje es lo que vuelve en soles. */
function TablaDeLaRegla({ cancelacion }: Pick<ClubPublico, "cancelacion">) {
  if (!cancelacion) return <p>La regla de cancelación <DatoPendiente texto="aún no se publica" />.</p>;
  return (
    <div className="documento-legal__desliza">
      <table>
        <thead><tr><th scope="col">Si cancelas</th><th scope="col">Se devuelve</th><th scope="col">Ejemplo con S/ 100 de adelanto</th></tr></thead>
        <tbody>
          {reglaEnPalabras(cancelacion).map((fila) => (
            <tr key={fila.cuando}>
              <td>{fila.cuando}</td>
              <td>{fila.devolucion}</td>
              <td className="tabular-nums">Recibes S/ {fila.porcentaje}.00</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Lo pagado de más vuelve al cancelar; si no se presenta, no se devuelve nada (antes de pagar, Ley 29571). */
const SI_PAGASTE_DE_MAS_O_NO_LLEGAS: ApartadoLegal[] = [
  {
    id: "excedente",
    titulo: "¿Y si pagué el total?",
    contenido: <p>Lo que pagaste por encima del adelanto se devuelve siempre, canceles cuando canceles. La regla solo se aplica al adelanto.</p>,
  },
  {
    id: "ausencia",
    titulo: "¿Y si no me presento?",
    contenido: <p>Si no te presentas, no se devuelve lo pagado: ni el adelanto ni lo que hayas pagado por encima. El saldo del turno no se cobra. Si no vas a llegar, cancela antes del inicio del turno.</p>,
  },
];

/** Cómo se recibe lo que se devuelve: a los medios, todo en recepción o todo como crédito; lo del QR, aparte. */
const COMO_SE_DEVUELVE: ApartadoLegal[] = [
  {
    id: "como-recibo",
    titulo: "¿Cómo recibo lo que se devuelve?",
    contenido: (
      <>
        <p>Al cancelar eliges una de estas formas. Nunca te imponemos el crédito.</p>
        <ul>
          <li><strong>A los medios con que pagaste:</strong> lo pagado en la web con tarjeta vuelve a esa tarjeta y lo pagado con Yape vuelve a ese Yape, solos. Si pagaste en varias partes, cada medio recibe como máximo lo que se le cobró.</li>
          <li><strong>Todo en recepción:</strong> te lo entregamos en el local, en efectivo, Yape o Plin, cuando vas con tu documento de identidad.</li>
          <li><strong>Todo como crédito:</strong> para pagar el adelanto de otra reserva. No vence. Se ofrece si la regla de tu reserva lo permite.</li>
        </ul>
        <p>Por seguridad, lo pagado con tarjeta solo vuelve a esa tarjeta, o se entrega en persona en recepción: nunca lo enviamos a otra cuenta o a otro número que se escriba en la web.</p>
      </>
    ),
  },
  {
    id: "qr",
    titulo: "¿Y si pagué con QR?",
    contenido: <p>El QR se muestra al final, cuando los demás medios ya se cobraron, y completa lo que falta. Lo pagado con QR (desde Yape, Plin u otra app) no se puede devolver al QR: la pasarela de pagos no lo permite. Esa parte se devuelve como crédito o en recepción, como elijas; si la regla de tu reserva no ofrece crédito, en recepción. Lo mismo vale para lo que pagaste en el local o con crédito. Te lo avisamos antes de que pagues con QR.</p>,
  },
];

/** Política de reservas, cancelación y devoluciones, armada con la regla que guardó administración (marco legal §9). */
export function apartadosDeLasCancelaciones({ cancelacion, adelanto }: Pick<ClubPublico, "cancelacion" | "adelanto">): ApartadoLegal[] {
  return [
    {
      id: "adelanto",
      titulo: "¿Cuánto pago para reservar?",
      contenido: <p>{adelanto ? `El adelanto es el ${adelanto} % del precio del turno` : "El adelanto aún no se publica"}. También puedes pagar el total. La reserva se confirma cuando se confirma el pago; el resto se paga en el local.</p>,
    },
    {
      id: "regla",
      titulo: "¿Cuánto se devuelve si cancelo?",
      contenido: (
        <>
          <p>Depende de cuánto antes del inicio del turno confirmes la cancelación:</p>
          <TablaDeLaRegla cancelacion={cancelacion} />
          <p>El límite exacto cuenta a tu favor: si la regla dice «24 horas antes o más» y cancelas justo 24 horas antes, recibes ese porcentaje.</p>
          <p>Si el porcentaje deja céntimos sueltos, se redondea hacia arriba a 10 céntimos, sin pasar de lo que pagaste: el 50 % de un adelanto de S/ 41.70 es S/ 20.85 y recibes S/ 20.90.</p>
        </>
      ),
    },
    ...SI_PAGASTE_DE_MAS_O_NO_LLEGAS,
    ...COMO_SE_DEVUELVE,
    {
      id: "como",
      titulo: "¿Cómo cancelo?",
      contenido: <p>Desde tu cuenta, en «Mis reservas», antes de que empiece el turno. Antes de confirmar ves cuánto se devuelve. Si el turno ya empezó, ya no se cancela por la web.</p>,
    },
    {
      id: "plazo",
      titulo: "¿Cuándo llega mi devolución?",
      contenido: <p>Lo que vuelve a tu tarjeta o a tu Yape se pide apenas confirmas la cancelación y se procesa en un máximo de 15 días hábiles; cuánto tarda en verse depende de tu banco. Lo que recibes en recepción te lo entregamos cuando vas con tu documento de identidad, y el crédito queda disponible en tu cuenta.</p>,
    },
    {
      id: "vencida",
      titulo: "¿Y si mi reserva vence sin completar el pago?",
      contenido: <p>El turno se libera y lo que hayas pagado con tarjeta o Yape vuelve solo a su medio. El pago con QR va siempre al final y completa lo que falta: si se paga, tu reserva queda pagada; si no lo pagas a tiempo, vence sin cobrarte.</p>,
    },
    {
      id: "local",
      titulo: "¿Y si el local cancela o la cancha falla?",
      contenido: <p>Si el local no puede darte la cancha, eliges entre la devolución del 100 %, reprogramar sin costo o un crédito. Si el turno se interrumpe a la mitad, se devuelve la parte no jugada.</p>,
    },
    {
      id: "regla-de-tu-reserva",
      titulo: "¿Qué regla se aplica a mi reserva?",
      contenido: <p>La que regía cuando la hiciste. Si la regla cambia después, tu reserva no se ve afectada.</p>,
    },
  ];
}
