/** Las marcas que se reconocen por los primeros dígitos de la tarjeta. */
export type MarcaDeTarjeta = "VISA" | "MASTERCARD" | "AMEX" | "DINERS";

export interface DatosDeLaTarjeta {
  numero: string;
  /** MM/AA, como en la tarjeta. */
  vencimiento: string;
  cvv: string;
}

const MARCAS: [MarcaDeTarjeta, RegExp][] = [
  ["AMEX", /^3[47]/],
  ["DINERS", /^3(0[0-5]|[68])/],
  ["VISA", /^4/],
  ["MASTERCARD", /^(5[1-5]|2(2[2-9][1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720))/],
];

const soloDigitos = (valor: string) => valor.replace(/\D/g, "");

export function marcaDeLaTarjeta(numero: string): MarcaDeTarjeta | undefined {
  const digitos = soloDigitos(numero);
  return MARCAS.find(([, prefijo]) => prefijo.test(digitos))?.[0];
}

/** El número como se lee en la tarjeta: de a 4, o 4-6-5 en American Express. */
export function formatearNumero(valor: string): string {
  const digitos = soloDigitos(valor).slice(0, 19);
  if (marcaDeLaTarjeta(digitos) === "AMEX")
    return [digitos.slice(0, 4), digitos.slice(4, 10), digitos.slice(10, 15)].filter(Boolean).join(" ");
  return digitos.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** Cómo se ve el número en el dibujo de la tarjeta: lo escrito y puntos hasta su largo (15 en American Express). */
export function numeroEnLaTarjeta(numero: string): string {
  const digitos = soloDigitos(numero);
  const largo = marcaDeLaTarjeta(digitos) === "AMEX" ? 15 : 16;
  const completo = (digitos + "•".repeat(Math.max(0, largo - digitos.length))).slice(0, Math.max(largo, digitos.length));
  if (largo === 15) return [completo.slice(0, 4), completo.slice(4, 10), completo.slice(10)].join(" ");
  return completo.replace(/(.{4})(?=.)/g, "$1 ");
}

export function formatearVencimiento(valor: string): string {
  const digitos = soloDigitos(valor).slice(0, 4);
  return digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2)}` : digitos;
}

// Algoritmo de Luhn: el último dígito verifica los demás (ISO/IEC 7812-1).
function cumpleLuhn(digitos: string): boolean {
  let suma = 0;
  [...digitos].reverse().forEach((digito, posicion) => {
    const valor = Number(digito) * (posicion % 2 ? 2 : 1);
    suma += valor > 9 ? valor - 9 : valor;
  });
  return suma % 10 === 0;
}

function errorDelNumero(numero: string): string | undefined {
  const digitos = soloDigitos(numero);
  if (!digitos) return "Ingresa el número de la tarjeta.";
  if (digitos.length < 13 || !cumpleLuhn(digitos)) return "Revisa el número de la tarjeta.";
}

function errorDelVencimiento(vencimiento: string, hoy: Date): string | undefined {
  const partes = /^(\d{2})\/(\d{2})$/.exec(vencimiento);
  const mes = Number(partes?.[1]);
  if (!partes || mes < 1 || mes > 12) return "Ingresa el mes y el año como en la tarjeta: MM/AA.";
  const anio = 2000 + Number(partes[2]);
  // Vence al terminar ese mes.
  if (anio * 12 + mes < hoy.getFullYear() * 12 + hoy.getMonth() + 1) return "La tarjeta está vencida.";
}

function errorDelCvv(cvv: string, marca: MarcaDeTarjeta | undefined): string | undefined {
  const esAmex = marca === "AMEX";
  if (!new RegExp(`^\\d{${esAmex ? 4 : 3}}$`).test(cvv))
    return esAmex ? "Ingresa los 4 dígitos del frente." : "Ingresa los 3 dígitos del reverso.";
}

/** Los errores de cada dato de la tarjeta antes de enviarla a la pasarela. */
export function erroresDeLaTarjeta(datos: DatosDeLaTarjeta, hoy: Date): Partial<Record<keyof DatosDeLaTarjeta, string>> {
  const errores = {
    numero: errorDelNumero(datos.numero),
    vencimiento: errorDelVencimiento(datos.vencimiento, hoy),
    cvv: errorDelCvv(datos.cvv, marcaDeLaTarjeta(datos.numero)),
  };
  return Object.fromEntries(Object.entries(errores).filter(([, error]) => error));
}
