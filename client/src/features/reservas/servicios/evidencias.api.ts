import { enviarJson } from "@/compartido/api/enviar-json";

export interface EvidenciaSubida {
  id: number;
  sha256: string;
  mime: string;
  tamanoBytes: number;
}

export function subirEvidenciaDePago(imagenBase64: string, senal?: AbortSignal) {
  return enviarJson<EvidenciaSubida>(
    "/api/recepcion/evidencias-de-pago",
    "POST",
    { imagenBase64 },
    senal,
  );
}
