const MIMES_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAXIMO_BYTES = 2 * 1024 * 1024;
const LADO_MAXIMO = 1600;

export interface CapturaPreparada {
  imagenBase64: string;
  vistaPrevia: string;
}

function leerComoDataUrl(archivo: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") resolver(lector.result);
      else rechazar(new Error("No se pudo leer la imagen seleccionada."));
    };
    lector.onerror = () => rechazar(new Error("No se pudo leer la imagen seleccionada."));
    lector.readAsDataURL(archivo);
  });
}

function bytesDeDataUrl(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor((base64.length * 3) / 4);
}

async function intentarComprimirConCanvas(archivo: File): Promise<string | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
  try {
    const mapa = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(mapa.width, mapa.height, 1));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(mapa.width * escala));
    lienzo.height = Math.max(1, Math.round(mapa.height * escala));
    const contexto = lienzo.getContext("2d");
    if (!contexto) {
      mapa.close();
      return null;
    }
    contexto.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
    mapa.close();
    return lienzo.toDataURL("image/jpeg", 0.84);
  } catch {
    return null;
  }
}

/** Valida tipo y peso de una captura, la reduce si es grande y la entrega lista en base64. */
export async function prepararCapturaParaSubir(archivo: File): Promise<CapturaPreparada> {
  if (!MIMES_PERMITIDOS.has(archivo.type)) {
    throw new Error("Sube una imagen JPG, PNG o WebP.");
  }
  const comprimida = archivo.size > 350_000 ? await intentarComprimirConCanvas(archivo) : null;
  const dataUrl = comprimida ?? (await leerComoDataUrl(archivo));
  if (bytesDeDataUrl(dataUrl) > MAXIMO_BYTES) {
    throw new Error("La imagen supera los 2 MB. Toma otra captura o recórtala.");
  }
  return { imagenBase64: dataUrl, vistaPrevia: dataUrl };
}
