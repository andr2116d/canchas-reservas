import Link from "next/link";
import { fechaEnLima } from "./fecha-en-lima";

/** Las reglas del local cuyas versiones se consultan en el historial de cambios. */
export type CategoriaDeRegla = "HORARIO" | "TARIFAS" | "CANCELACION" | "ADELANTO" | "PLAZO_DE_PAGO" | "TOPE_DE_TURNOS" | "VENTANA_DE_LLEGADA" | "DATOS_DEL_LOCAL";

interface VersionGuardada {
  guardadaEn: string;
  guardadaPor: string;
}

interface VigenciaDeVersionProps {
  /** La versión que rige; falta si todavía no se guardó ninguna. */
  vigente?: VersionGuardada | null;
  /** Qué pasa mientras no hay versión guardada. */
  sinVersion: string;
  /** Sin versión, el aviso se resalta si falta algo para que funcione. */
  falta?: boolean;
  /** Con versión, enlaza a sus cambios en el historial. */
  categoria?: CategoriaDeRegla;
}

/** Desde cuándo rige una regla del local, quién la guardó y dónde ver sus cambios; sin versión, lo que pasa mientras tanto. */
export function VigenciaDeVersion({ vigente, sinVersion, falta = true, categoria }: VigenciaDeVersionProps) {
  if (!vigente) return <p className={`text-sm ${falta ? "font-semibold text-error" : "text-grava"}`}>{sinVersion}</p>;
  return (
    <p className="text-sm text-grava">
      Vigente desde <time dateTime={vigente.guardadaEn}>{fechaEnLima(vigente.guardadaEn)}</time> · por {vigente.guardadaPor}
      {categoria && (
        <>
          {" · "}
          <Link href={`/administracion/historial?categoria=${categoria}`} className="font-semibold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella">
            Ver cambios
          </Link>
        </>
      )}
    </p>
  );
}
