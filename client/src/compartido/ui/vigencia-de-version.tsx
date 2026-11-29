import { fechaEnLima } from "./fecha-en-lima";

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
}

/** Desde cuándo rige una regla del local y quién la guardó; sin versión, lo que pasa mientras tanto. */
export function VigenciaDeVersion({ vigente, sinVersion, falta = true }: VigenciaDeVersionProps) {
  if (!vigente) return <p className={`text-sm ${falta ? "font-semibold text-error" : "text-grava"}`}>{sinVersion}</p>;
  return (
    <p className="text-sm text-grava">
      Vigente desde <time dateTime={vigente.guardadaEn}>{fechaEnLima(vigente.guardadaEn)}</time> · por {vigente.guardadaPor}
    </p>
  );
}
