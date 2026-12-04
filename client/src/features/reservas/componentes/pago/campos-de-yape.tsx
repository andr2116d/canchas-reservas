import type { DatosDeYape } from "../../utilidades/yape";
import { CampoDePago } from "./campo-de-pago";

interface CamposDeYapeProps {
  valor: DatosDeYape;
  errores: Partial<Record<keyof DatosDeYape, string>>;
  alCambiar: (yape: DatosDeYape) => void;
}

/** El celular y el código de aprobación de Yape, que van directo a Culqi por el monto exacto de esa parte. */
export function CamposDeYape({ valor, errores, alCambiar }: CamposDeYapeProps) {
  const cambiar = (cambios: Partial<DatosDeYape>) => alCambiar({ ...valor, ...cambios });
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-semibold text-tinta">Tu Yape</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <CampoDePago id="celular-de-yape" etiqueta="Celular de tu Yape" inputMode="numeric" autoComplete="tel-national" placeholder="987654321" value={valor.celular} error={errores.celular} alCambiar={(celular) => cambiar({ celular: celular.replace(/\D/g, "").slice(0, 9) })} />
        <CampoDePago id="codigo-de-yape" etiqueta="Código de aprobación" ayuda="Lo encuentras en tu app de Yape, en «Código de aprobación». Escríbelo al final: vence en 2 minutos." inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={valor.codigo} error={errores.codigo} alCambiar={(codigo) => cambiar({ codigo: codigo.replace(/\D/g, "").slice(0, 6) })} />
      </div>
    </fieldset>
  );
}
