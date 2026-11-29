import type { Regla } from "@/compartido/formulario/reglas-de-datos-personales";

interface ReglasDelTexto {
  /** Cómo se nombra en los mensajes, con su artículo: «la razón social». */
  nombre: string;
  minimo: number;
  maximo: number;
}

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Largo y letras de un texto del local; los caracteres los limita el filtro al escribir. */
function reglaDeTexto({ nombre, minimo, maximo }: ReglasDelTexto): Regla {
  return (valor) => {
    const limpio = valor.trim().replace(/\s+/g, " ");
    if (limpio === "") return `Ingresa ${nombre}.`;
    if (limpio.length < minimo) return `${mayuscula(nombre)} debe tener al menos ${minimo} caracteres.`;
    if (limpio.length > maximo) return `${mayuscula(nombre)} no puede tener más de ${maximo} caracteres.`;
    if (!/\p{L}/u.test(limpio)) return `${mayuscula(nombre)} debe tener letras.`;
  };
}

/** Deja escribir solo letras, números, espacios y los signos del campo: lo demás se descarta. */
const soloConSignos = (signos: string) => {
  const fuera = new RegExp(`[^\\p{L}\\p{M}0-9 ${signos.replace(/[\\\]^-]/g, "\\$&")}]`, "gu");
  return (valor: string) => valor.replace(fuera, "");
};

export const reglaDeRazonSocial = reglaDeTexto({ nombre: "la razón social", minimo: 3, maximo: 150 });
export const reglaDeDireccion = reglaDeTexto({ nombre: "la dirección", minimo: 5, maximo: 150 });
export const filtrarRazonSocial = soloConSignos(".,&-()/");
export const filtrarDireccion = soloConSignos(".,#°º-/");
