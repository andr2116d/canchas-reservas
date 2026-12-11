import type { ClubPublico } from "@/compartido/club/servicios/club";
import { reglaEnPalabras } from "@/compartido/club/utilidades/regla-en-palabras";
import type { ApartadoLegal } from "../componentes/documento-legal";
import { DatoPendiente } from "../componentes/dato-pendiente";

export const VIGENCIA_DE_LAS_CANCELACIONES = "11 de diciembre de 2026";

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
              <td className="font-semibold tabular-nums">Recibes S/ {fila.porcentaje}.00</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Varios turnos seguidos: cancelación hora por hora, recorte en recepción y salida anticipada (marco legal §2.6). */
const VARIOS_TURNOS_Y_SALIDA: ApartadoLegal[] = [
  {
    id: "varios-turnos",
    titulo: "¿Cómo se calcula si reservé varios turnos seguidos?",
    contenido: (
      <>
        <p>En la web se cancela la reserva completa (no turnos sueltos) y la anticipación se mide hora por hora: cada turno sigue la regla según cuánto falta para su propia hora de inicio.</p>
        <p>El adelanto de la reserva se reparte entre los turnos en proporción al precio de cada uno. Si tenías una reserva por pagar con partes cobradas que no cubrían todo el adelanto, lo pagado se reparte en la misma proporción. Lo que devuelve cada hora se redondea hacia arriba a 10 céntimos, sin pasar de lo pagado por esa hora.</p>
        <p className="documento-legal__ejemplo"><strong>Ejemplo:</strong> reservas 2 turnos seguidos (de 18:00 a 19:00 y de 19:00 a 20:00) con S/ 90.00 de adelanto (S/ 45.00 por cada hora) y cancelas a las 12:30. Para el turno de las 18:00 faltan 5 h 30 min y para el de las 19:00 faltan 6 h 30 min: cada hora recibe el porcentaje que corresponde a su propia anticipación.</p>
        <p>Con cuenta, el crédito se ofrece solo si todas las horas que devuelven algo caen en rangos que permiten crédito; si alguna no lo permite, todo se devuelve en dinero.</p>
        <p>Si agregas un turno seguido en recepción y luego pides quitarlo antes de que empiece, se aplica la regla guardada en tu reserva a ese turno, según cuánto falte para su inicio.</p>
      </>
    ),
  },
  {
    id: "quitar-o-salir",
    titulo: "¿Puedo quitar los últimos turnos o irme antes?",
    contenido: (
      <>
        <p><strong>Quitar los últimos turnos en recepción:</strong> puedes pedir que se quiten los últimos turnos de tu reserva antes de que empiece cada uno, incluso con el partido ya en juego. Cada turno quitado sigue la regla según cuánto falta para su inicio y solo puede retenerse su parte del adelanto; pagas lo que juegas más lo retenido, y si ya habías pagado de más, te devolvemos la diferencia.</p>
        <p className="documento-legal__ejemplo"><strong>Ejemplo:</strong> con una regla que devuelve 100 % desde 24 h, 50 % desde 6 h y 0 % con menos tiempo, reservas 4 turnos de 08:00 a 12:00 a S/ 80.00 cada uno y pagas S/ 160.00 de adelanto (S/ 40.00 por turno). A las 09:50 quitas de 10:00 a 12:00: se retienen S/ 80.00 (los adelantos de esas 2 horas), los 2 turnos que juegas valen S/ 160.00 y pagas la diferencia de S/ 80.00.</p>
        <p><strong>Irse antes sin pedir devolución:</strong> al hacer check-in ya se pagó el saldo completo. Si tu equipo se retira antes y recepción marca la salida anticipada, no se devuelve dinero, los turnos que aún no empiezan se liberan de forma irreversible y el local puede volver a venderlos a otros clientes.</p>
      </>
    ),
  },
];

/** Lo pagado de más vuelve siempre, tanto al cancelar como si no te presentas (antes de pagar, Ley 29571). */
const SI_PAGASTE_DE_MAS_O_NO_LLEGAS: ApartadoLegal[] = [
  {
    id: "excedente",
    titulo: "¿Y si pagué el total?",
    contenido: <p>Lo que pagaste por encima del adelanto se devuelve siempre, canceles cuando canceles. La regla solo se aplica al adelanto.</p>,
  },
  {
    id: "ausencia",
    titulo: "¿Y si no me presento?",
    contenido: <p>Si no te presentas dentro de la tolerancia de llegada, se retiene el adelanto que guardó tu reserva y se devuelve lo que hayas pagado por encima, igual que al cancelar tarde; el saldo pendiente no se cobra. Lo cobrado en línea con tarjeta o Yape vuelve solo a ese medio, lo pagado con crédito vuelve a tu crédito y lo pagado en el local se devuelve en recepción (hasta en 15 días hábiles). En reservas de varios turnos, la tolerancia llega hasta después del inicio del último turno, pero las horas que ya pasaron no se devuelven.</p>,
  },
];

/** Cómo se recibe lo que se devuelve: con cuenta o sin cuenta, y qué pasa con el QR si está activo. */
const COMO_RECIBO: ApartadoLegal = {
  id: "como-recibo",
  titulo: "¿Cómo recibo lo que se devuelve?",
  contenido: (
    <>
      <p>Si reservaste con cuenta, al cancelar eliges una de estas formas. Lo que pagaste en dinero nunca te lo imponemos como crédito.</p>
      <ul>
        <li><strong>A los medios con que pagaste:</strong> lo pagado en la web con tarjeta vuelve a esa tarjeta y lo pagado con Yape vuelve a ese Yape, solos. Lo pagado con crédito vuelve a tu crédito. Si pagaste en varias partes, cada medio recibe como máximo lo que se le cobró.</li>
        <li><strong>Todo en recepción:</strong> te lo entregamos en el local, en efectivo, Yape o Plin, cuando vas con tu documento de identidad. No se ofrece si algo de lo que se devuelve se pagó con tarjeta o con crédito.</li>
        <li><strong>Todo como crédito:</strong> para pagar el adelanto de otra reserva. No vence. Se ofrece si la regla de tu reserva lo permite.</li>
      </ul>
      <p>Por seguridad, lo pagado con tarjeta solo vuelve a esa tarjeta o queda como crédito: nunca se entrega en efectivo ni lo enviamos a otra cuenta o a otro número que se escriba en la web. Lo pagado con crédito vuelve siempre como crédito: no se entrega en dinero.</p>
      <p>Si reservaste sin cuenta, la devolución vuelve solo al medio en línea con que pagaste (tarjeta o Yape): no se ofrece crédito ni retiro en recepción.</p>
    </>
  ),
};

const APARTADO_DEL_QR: ApartadoLegal = {
  id: "qr",
  titulo: "¿Y si pagué con QR?",
  contenido: <p>El QR se muestra al final, cuando los demás medios ya se cobraron, y completa lo que falta. Lo pagado con QR (desde Yape, Plin u otra app) no se puede devolver al QR: la pasarela de pagos no lo permite. Si reservaste con cuenta, esa parte se devuelve como crédito o en recepción, como elijas (o en recepción si tu regla no ofrece crédito); lo mismo vale para lo pagado en el local. Si reservaste sin cuenta, esa parte se devuelve en dinero. Te lo avisamos antes de que pagues con QR.</p>,
};

const apartadoDeVencida = (conQr: boolean): ApartadoLegal => ({
  id: "vencida",
  titulo: "¿Y si mi reserva vence sin completar el pago?",
  contenido: (
    <p>
      Los turnos se liberan y lo que hayas pagado con tarjeta o Yape vuelve solo a su medio.
      {conQr ? " El pago con QR va siempre al final y completa lo que falta: si se paga, tu reserva queda pagada; si no lo pagas a tiempo, vence sin cobrarte." : ""}
    </p>
  ),
});

const COMO_Y_PLAZO: ApartadoLegal[] = [
  {
    id: "como",
    titulo: "¿Cómo cancelo?",
    contenido: <p>Con cuenta, desde «Mis reservas». Sin cuenta, desde el enlace privado que recibiste por correo. En ambos casos, antes de que empiece el primer turno; antes de confirmar ves cuánto se devuelve. Si el turno ya empezó, ya no se cancela por la web.</p>,
  },
  {
    id: "plazo",
    titulo: "¿Cuándo llega mi devolución?",
    contenido: <p>Lo que vuelve a tu tarjeta o a tu Yape se pide apenas confirmas la cancelación y se procesa en un máximo de 15 días hábiles; cuánto tarda en verse depende de tu banco. Lo que recibes en recepción te lo entregamos cuando vas con tu documento de identidad, y el crédito queda disponible en tu cuenta.</p>,
  },
];

const LOCAL_Y_REGLA: ApartadoLegal[] = [
  {
    id: "local",
    titulo: "¿Y si el local cancela o la cancha falla?",
    contenido: <p>Si el local no puede darte la cancha, te avisamos y eliges entre la devolución del 100 % de lo pagado, otra cancha del mismo tamaño en el mismo horario si hay una libre, o un crédito por todo lo pagado para jugar otro día sin costo. Si la falla corta un partido ya empezado, se devuelve en proporción la parte no jugada, a los medios con que pagaste o como crédito.</p>,
  },
  {
    id: "regla-de-tu-reserva",
    titulo: "¿Qué regla se aplica a mi reserva?",
    contenido: <p>La que regía cuando la hiciste. Si la regla cambia después, tu reserva no se ve afectada.</p>,
  },
];

/** Política de reservas, cancelación y devoluciones, armada con la regla que guardó administración (marco legal §9). */
export function apartadosDeLasCancelaciones({ cancelacion, adelanto, pagoConQr = true }: Pick<ClubPublico, "cancelacion" | "adelanto" | "pagoConQr">): ApartadoLegal[] {
  const conQr = pagoConQr !== false;
  return [
    {
      id: "adelanto",
      titulo: "¿Cuánto pago para reservar?",
      contenido: <p>{adelanto ? `El adelanto es el ${adelanto} % del precio del turno (o del total si reservas varios turnos seguidos)` : "El adelanto aún no se publica"}. También puedes pagar el total. La reserva se confirma cuando se confirma el pago; el resto se paga en el local.</p>,
    },
    {
      id: "regla",
      titulo: "¿Cuánto se devuelve si cancelo?",
      contenido: (
        <>
          <p>Depende de cuánto antes del inicio del turno confirmes la cancelación:</p>
          <TablaDeLaRegla cancelacion={cancelacion} />
          <p>El límite exacto cuenta a tu favor: si la regla dice «24 horas antes o más» y cancelas justo 24 horas antes, recibes ese porcentaje.</p>
          <p className="documento-legal__ejemplo"><strong>Redondeo a tu favor:</strong> Si el porcentaje deja céntimos sueltos, se redondea hacia arriba a 10 céntimos, sin pasar de lo que pagaste: el 50 % de un adelanto de S/ 41.70 es S/ 20.85 y recibes S/ 20.90.</p>
        </>
      ),
    },
    ...VARIOS_TURNOS_Y_SALIDA,
    ...SI_PAGASTE_DE_MAS_O_NO_LLEGAS,
    COMO_RECIBO,
    ...(conQr ? [APARTADO_DEL_QR] : []),
    ...COMO_Y_PLAZO,
    apartadoDeVencida(conQr),
    ...LOCAL_Y_REGLA,
  ];
}
