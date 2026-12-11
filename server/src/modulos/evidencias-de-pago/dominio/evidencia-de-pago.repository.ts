import type { MimeDeEvidencia } from './imagen-de-evidencia';

export const EVIDENCIAS_DE_PAGO_REPOSITORY = Symbol(
  'EVIDENCIAS_DE_PAGO_REPOSITORY',
);

export interface EvidenciaPendienteNueva {
  subidaPorId: number;
  claveS3: string;
  mime: MimeDeEvidencia;
  tamanoBytes: number;
  archivoSha256: string;
  expiraEn: Date;
}

export interface EvidenciaGuardada {
  id: number;
  claveS3: string;
  mime: MimeDeEvidencia;
}

export interface EvidenciasDePagoRepository {
  existeAsociadaConSha256(sha256: string): Promise<boolean>;
  crearPendiente(datos: EvidenciaPendienteNueva): Promise<{ id: number }>;
  buscarPorPago(pagoId: number): Promise<EvidenciaGuardada | null>;
}
