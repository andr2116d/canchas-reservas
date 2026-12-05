import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Una textura dibujada una sola vez en un canvas: nada se descarga y cabe en cualquier equipo. */
function textura(ancho: number, alto: number, dibujar: (pincel: CanvasRenderingContext2D) => void): CanvasTexture {
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const pincel = lienzo.getContext("2d");
  if (pincel) dibujar(pincel);
  const resultado = new CanvasTexture(lienzo);
  resultado.colorSpace = SRGBColorSpace;
  return resultado;
}

/** Las líneas de tiza de una cancha vista desde arriba: borde, media cancha, círculo y áreas. */
export function lineasDeLaCancha(): CanvasTexture {
  return textura(256, 160, (p) => {
    p.strokeStyle = "rgba(255,255,255,0.9)";
    p.lineWidth = 5;
    p.strokeRect(8, 8, 240, 144);
    p.beginPath();
    p.moveTo(128, 8);
    p.lineTo(128, 152);
    p.stroke();
    p.beginPath();
    p.arc(128, 80, 24, 0, Math.PI * 2);
    p.stroke();
    p.strokeRect(8, 48, 34, 64);
    p.strokeRect(214, 48, 34, 64);
  });
}

/** Franjas de césped cortado para el terreno; se repiten a lo largo. */
export function franjasDelTerreno(): CanvasTexture {
  const resultado = textura(64, 8, (p) => {
    p.fillStyle = "#ffffff";
    p.fillRect(0, 0, 64, 8);
    p.fillStyle = "#e7ece9";
    p.fillRect(32, 0, 32, 8);
  });
  resultado.wrapS = RepeatWrapping;
  resultado.wrapT = RepeatWrapping;
  return resultado;
}

/** Rayas de obra para una cancha en mantenimiento, como en el resto de la web. */
export function rayasDeMantenimiento(): CanvasTexture {
  return textura(128, 128, (p) => {
    p.fillStyle = "#2a2f2c";
    p.fillRect(0, 0, 128, 128);
    p.strokeStyle = "#e5b93c";
    p.lineWidth = 14;
    for (let i = -128; i < 256; i += 40) {
      p.beginPath();
      p.moveTo(i, 128);
      p.lineTo(i + 128, 0);
      p.stroke();
    }
  });
}

/** El halo de un reflector: blanco cálido al centro que se apaga hacia el borde. */
export function haloDeReflector(): CanvasTexture {
  return textura(128, 128, (p) => {
    const degradado = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    degradado.addColorStop(0, "rgba(255,248,214,0.55)");
    degradado.addColorStop(0.6, "rgba(255,248,214,0.18)");
    degradado.addColorStop(1, "rgba(255,248,214,0)");
    p.fillStyle = degradado;
    p.fillRect(0, 0, 128, 128);
  });
}
