"use client";

import type { PointerEvent } from "react";
import { LogoDeTarjeta, type NombreDeTarjeta } from "@/compartido/ui/medios-de-pago";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { type DatosDeLaTarjeta, type MarcaDeTarjeta, marcaDeLaTarjeta, numeroEnLaTarjeta } from "../../utilidades/tarjeta";

const NOMBRE_DE_LA_MARCA: Record<MarcaDeTarjeta, NombreDeTarjeta> = { VISA: "Visa", MASTERCARD: "Mastercard", AMEX: "American Express", DINERS: "Diners Club" };

/** Con el mouse, la tarjeta se inclina hacia el puntero y el brillo lo sigue; sin rerender. */
function inclinar(evento: PointerEvent<HTMLDivElement>) {
  if (evento.pointerType !== "mouse") return;
  const caja = evento.currentTarget.getBoundingClientRect();
  const x = (evento.clientX - caja.left) / caja.width;
  const y = (evento.clientY - caja.top) / caja.height;
  const estilo = evento.currentTarget.style;
  estilo.setProperty("--giro-x", `${((0.5 - y) * 14).toFixed(2)}deg`);
  estilo.setProperty("--giro-y", `${((x - 0.5) * 18).toFixed(2)}deg`);
  estilo.setProperty("--brillo-x", `${(x * 100).toFixed(1)}%`);
  estilo.setProperty("--brillo-y", `${(y * 100).toFixed(1)}%`);
}

function enderezar(evento: PointerEvent<HTMLDivElement>) {
  for (const propiedad of ["--giro-x", "--giro-y", "--brillo-x", "--brillo-y"]) evento.currentTarget.style.removeProperty(propiedad);
}

/** Cada número escrito entra con su propio golpe; los puntos esperan su turno. */
function Numero({ numero }: { numero: string }) {
  return (
    <p className="tarjeta-animada__numero">
      {[...numeroEnLaTarjeta(numero)].map((signo, posicion) => (
        <span key={`${posicion}-${signo}`} data-escrito={/\d/.test(signo) ? "" : undefined}>{signo}</span>
      ))}
    </p>
  );
}

interface TarjetaAnimadaProps {
  datos: DatosDeLaTarjeta;
  /** Si se está escribiendo el CVV: la tarjeta se da vuelta, salvo American Express, que lo lleva al frente. */
  deEspaldas: boolean;
  monto?: string;
}

/**
 * La tarjeta que se va llenando mientras se escribe: la marca, el número, el vencimiento y cuánto
 * se paga con ella. Es un dibujo (los datos se leen en los campos) y el CVV solo se ve con puntos.
 */
export function TarjetaAnimada({ datos, deEspaldas, monto }: TarjetaAnimadaProps) {
  const marca = marcaDeLaTarjeta(datos.numero);
  const esAmex = marca === "AMEX";
  const puntosDelCvv = "•".repeat(datos.cvv.length);
  return (
    <div aria-hidden="true" className="tarjeta-animada" data-marca={marca ?? "NINGUNA"} data-de-espaldas={deEspaldas && !esAmex ? "" : undefined} onPointerMove={inclinar} onPointerLeave={enderezar}>
      <div className="tarjeta-animada__giro">
        <div className="tarjeta-animada__cara tarjeta-animada__frente">
          <div className="tarjeta-animada__arriba">
            <span className="tarjeta-animada__chip" />
            {marca ? <LogoDeTarjeta key={marca} nombre={NOMBRE_DE_LA_MARCA[marca]} enSuColor={false} className="tarjeta-animada__marca" /> : <span className="tarjeta-animada__sin-marca">La Previa</span>}
          </div>
          <Numero numero={datos.numero} />
          {esAmex && <p className="tarjeta-animada__cvv-al-frente" data-activo={deEspaldas ? "" : undefined}>Código {puntosDelCvv || "••••"}</p>}
          <div className="tarjeta-animada__abajo">
            <span>{monto ? `Paga ${enSoles(monto)} en La Previa` : "Pago en La Previa"}</span>
            <span>Vence <strong>{datos.vencimiento || "MM/AA"}</strong></span>
          </div>
        </div>
        <div className="tarjeta-animada__cara tarjeta-animada__dorso">
          <span className="tarjeta-animada__banda" />
          <div className="tarjeta-animada__firma"><span /><strong>{puntosDelCvv || "•••"}</strong></div>
          <p>Los 3 números de atrás. Solo los ve tu banco.</p>
        </div>
      </div>
    </div>
  );
}
