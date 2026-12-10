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

/** Cómo se paga un turno: adelanto o total, en partes, los topes de cada medio, el redondeo y que el precio no cambia. */
export function ComoSeCobra({ adelanto }: Pick<ClubPublico, "adelanto">) {
  return (
    <section aria-labelledby="como-se-cobra-titulo" className="tarjeta-del-sitio flex flex-col gap-6">
      <h2 id="como-se-cobra-titulo" className={TITULO}>Cómo se cobra</h2>
      <dl className="cifras-del-cobro">
        <Cifra cifra={adelanto ? `${adelanto} %` : "Adelanto"}>{adelanto ? "del turno para separarlo, o pagas el total. El saldo, en el local." : "Pronto publicaremos con cuánto se separa un turno."}</Cifra>
        <Cifra cifra="3 partes">como máximo, entre tarjeta, Yape y QR. Si tienes crédito, se descuenta primero.</Cifra>
        <Cifra cifra="S/ 2000">por cobro con Yape, como máximo.</Cifra>
        <Cifra cifra="S/ 6 a S/ 500">con QR, que completa lo que falta pagar.</Cifra>
      </dl>
      <p className="text-grava">El precio no cambia mientras reservas: si la tarifa cambia antes de que confirmes, te mostramos el monto nuevo antes de separar. Los montos van en múltiplos de 10 céntimos, redondeados a tu favor: lo que pagas, hacia abajo; lo que recibes, hacia arriba. Los datos de tu tarjeta van directo a Culqi, la pasarela de pagos.</p>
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
