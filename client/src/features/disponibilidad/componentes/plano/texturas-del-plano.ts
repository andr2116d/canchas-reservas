import { CanvasTexture, SRGBColorSpace } from "three";

/**
 * Una textura dibujada una sola vez en un canvas: la luz y las sombras quedan «horneadas» en ella, así
 * la escena no calcula sombras en vivo y nada se descarga.
 */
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

/** Césped cortado en franjas, más oscuro hacia los bordes; se tiñe con el color del estado de la cancha. */
export function cespedCortado(): CanvasTexture {
  return textura(512, 288, (p) => {
    for (let i = 0; i < 12; i++) {
      p.fillStyle = i % 2 ? "#e9eee9" : "#ffffff";
      p.fillRect((i * 512) / 12, 0, 512 / 12 + 1, 288);
    }
    p.shadowColor = "rgba(0,0,0,0.45)";
    p.shadowBlur = 38;
    p.lineWidth = 60;
    p.strokeRect(-30, -30, 572, 348);
  });
}

/** Un área chica con su semicírculo, en el arco de la izquierda o de la derecha. */
function area(p: CanvasRenderingContext2D, lado: 1 | -1) {
  const x = lado === 1 ? 14 : 498;
  p.beginPath();
  p.moveTo(x, 82);
  p.lineTo(x + lado * 52, 82);
  p.lineTo(x + lado * 52, 206);
  p.lineTo(x, 206);
  p.stroke();
  p.beginPath();
  p.arc(x + lado * 52, 144, 22, -Math.PI / 2, Math.PI / 2, lado === -1);
  p.stroke();
}

/** Las líneas de tiza de una cancha vista desde arriba: borde, media cancha, círculo y áreas. */
export function lineasDeLaCancha(): CanvasTexture {
  return textura(512, 288, (p) => {
    p.strokeStyle = "rgba(255,255,255,0.92)";
    p.fillStyle = "#ffffff";
    p.lineWidth = 4;
    p.strokeRect(14, 14, 484, 260);
    p.beginPath();
    p.moveTo(256, 14);
    p.lineTo(256, 274);
    p.stroke();
    p.beginPath();
    p.arc(256, 144, 34, 0, Math.PI * 2);
    p.stroke();
    p.beginPath();
    p.arc(256, 144, 3, 0, Math.PI * 2);
    p.fill();
    area(p, 1);
    area(p, -1);
  });
}

/** La sombra difusa que una pieza deja en el suelo, para que no parezca flotar. */
export function sombraDeContacto(): CanvasTexture {
  return textura(128, 96, (p) => {
    p.shadowColor = "#000000";
    p.shadowBlur = 18;
    p.fillStyle = "rgba(0,0,0,0.85)";
    p.fillRect(22, 20, 84, 56);
  });
}

/** El charco de luz de un reflector sobre la cancha: cálido al centro y apagado hacia el borde. */
export function charcoDeLuz(): CanvasTexture {
  return textura(128, 128, (p) => {
    const degradado = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    degradado.addColorStop(0, "rgba(255,246,210,0.5)");
    degradado.addColorStop(0.55, "rgba(255,246,210,0.16)");
    degradado.addColorStop(1, "rgba(255,246,210,0)");
    p.fillStyle = degradado;
    p.fillRect(0, 0, 128, 128);
  });
}

/** El haz de un reflector: se apaga desde la lámpara hacia el suelo. */
export function hazDeLuz(): CanvasTexture {
  return textura(8, 128, (p) => {
    const degradado = p.createLinearGradient(0, 0, 0, 128);
    degradado.addColorStop(0, "rgba(255,248,220,0.5)");
    degradado.addColorStop(1, "rgba(255,248,220,0)");
    p.fillStyle = degradado;
    p.fillRect(0, 0, 8, 128);
  });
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
