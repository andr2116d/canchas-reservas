import { randomInt } from 'node:crypto';

const MAYUSCULAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MINUSCULAS = 'abcdefghijkmnopqrstuvwxyz';
const DIGITOS = '23456789';
const TODOS = MAYUSCULAS + MINUSCULAS + DIGITOS;
const LARGO = 12;

function elegir(alfabeto: string): string {
  return alfabeto[randomInt(alfabeto.length)];
}

/**
 * Genera una contraseña temporal aleatoria con generador criptográfico, sin
 * caracteres fáciles de confundir y cumpliendo siempre las reglas de seguridad.
 */
export function generarContrasenaTemporal(): string {
  const caracteres = [
    elegir(MAYUSCULAS),
    elegir(MAYUSCULAS),
    elegir(MINUSCULAS),
    elegir(MINUSCULAS),
    elegir(DIGITOS),
    elegir(DIGITOS),
  ];
  while (caracteres.length < LARGO) {
    caracteres.push(elegir(TODOS));
  }
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres.join('');
}
