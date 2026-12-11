import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { turnoMitadYMitad } from "../utilidades/lo-que-se-devuelve";

const TITULO = "font-titular text-3xl leading-none font-black text-tinta";

/** Una regla del cobro con su cifra en grande. */
function Cifra({ cifra, children }: { cifra: string; children: string }) {
  return (
    <div className="cifra-del-cobro">
      <dt>{cifra}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Cómo se paga un turno o varios seguidos: adelanto o total, partes, topes, redondeo y comprobantes. */
export function ComoSeCobra({ adelanto, turnosPorReserva = 4, pagoConQr = true }: Pick<ClubPublico, "adelanto"> & { turnosPorReserva?: number; pagoConQr?: boolean }) {
  return (
    <section aria-labelledby="como-se-cobra-titulo" className="tarjeta-del-sitio flex flex-col gap-6">
      <h2 id="como-se-cobra-titulo" className={TITULO}>Cómo se cobra</h2>
      <dl className="cifras-del-cobro">
        <Cifra cifra={adelanto ? `${adelanto} %` : "Adelanto"}>{adelanto ? "del turno o del total de tus turnos para separarlos, o pagas todo. El saldo, en el local." : "Pronto publicaremos con cuánto se separa un turno."}</Cifra>
        {turnosPorReserva > 1 && <Cifra cifra={`Hasta ${turnosPorReserva} turnos`}>seguidos en una misma reserva web, con un solo pago y adelanto.</Cifra>}
        <Cifra cifra={pagoConQr ? "3 partes" : "2 partes"}>
          {pagoConQr
            ? "como máximo, entre tarjeta, Yape y QR. Si tienes crédito con cuenta, se descuenta primero."
            : "como máximo, entre tarjeta y Yape. Si tienes crédito con cuenta, se descuenta primero."}
        </Cifra>
        <Cifra cifra="S/ 2000">por cobro con Yape, como máximo.</Cifra>
        {pagoConQr && <Cifra cifra="S/ 6 a S/ 500">con QR, que completa lo que falta pagar.</Cifra>}
      </dl>
      <p className="text-grava">
        Puedes reservar y pagar con cuenta o sin crear cuenta.{pagoConQr ? "" : " Pronto también podrás pagar con QR."} El precio no cambia mientras reservas: si la tarifa cambia antes de que confirmes, te mostramos el monto nuevo antes de separar. Los montos van en múltiplos de 10 céntimos, redondeados a tu favor: lo que pagas, hacia abajo; lo que recibes, hacia arriba. Puedes elegir boleta a tu nombre, boleta sin documento hasta S/ 700.00 o factura con RUC. Los datos de tu tarjeta van directo a Culqi, la pasarela de pagos.
      </p>
    </section>
  );
}

/** Si algún turno del horario empieza de día y termina de noche: cómo se cobra, con un ejemplo de las tarifas. */
export function TurnoQueCruzaLaNoche({ tarifas }: Pick<ClubPublico, "tarifas">) {
  const tarifa = tarifas.find((t) => t.cruzaLaNoche);
  if (!tarifa) return null;
  return (
    <section aria-labelledby="cruza-la-noche-titulo" className="tarjeta-del-sitio flex flex-col gap-3 text-grava">
      <h2 id="cruza-la-noche-titulo" className={TITULO}>Turnos que cruzan a la noche</h2>
      <p>Un turno que empieza de día y termina de noche se cobra en proporción: cada parte vale la tarifa de su franja por lo que dura.</p>
      <p className="ejemplo-del-cobro">
        Por ejemplo, un turno de {NOMBRE_DEL_TIPO[tarifa.tipo].toLowerCase()} con la mitad de día y la mitad de noche: la mitad de {enSoles(tarifa.precioDia)} más la mitad de {enSoles(tarifa.precioNoche)} = <strong className="text-tinta tabular-nums">{enSoles(turnoMitadYMitad(tarifa))}</strong>.
      </p>
    </section>
  );
}
