import type { Regla } from "@/compartido/formulario/reglas-de-datos-personales";

// Tipos de contribuyente de SUNAT: persona natural (10), entidades (15, 16, 17) y empresas (20).
const PREFIJOS = ["10", "15", "16", "17", "20"];
// Pesos del dígito verificador (módulo 11) para los primeros 10 dígitos.
const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

const digitoVerificador = (ruc: string) =>
  (11 - (PESOS.reduce((total, peso, i) => total + Number(ruc.charAt(i)) * peso, 0) % 11)) % 10;

/** RUC de SUNAT: 11 dígitos, un prefijo de tipo de contribuyente y su dígito verificador. */
export const reglaDeRuc: Regla = (valor) => {
  const limpio = valor.trim();
  if (limpio === "") return "Ingresa el RUC.";
  if (!/^\d+$/.test(limpio)) return "El RUC solo tiene números.";
  if (limpio.length !== 11) return "El RUC tiene 11 dígitos.";
  if (!PREFIJOS.includes(limpio.slice(0, 2))) return "El RUC empieza con 10, 15, 16, 17 o 20.";
  if (digitoVerificador(limpio) !== Number(limpio.charAt(10))) return "El RUC no es válido: revisa sus dígitos.";
};
