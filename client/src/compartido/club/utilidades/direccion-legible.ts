const CONECTORES = new Set(["de", "del", "y"]);
const ARTICULOS = new Set(["la", "las", "los", "el"]);
const ROMANO = /^[IVX]{2,}$/;

function conMayusculaInicial(palabra: string): string {
  const minuscula = palabra.toLocaleLowerCase("es");
  return minuscula.charAt(0).toLocaleUpperCase("es") + minuscula.slice(1);
}

/** Una palabra de una calle escrita toda en mayúsculas, como se escribe en una dirección. */
function palabraLegible(palabra: string, anterior: string | undefined): string {
  if (/\d/.test(palabra) || palabra.length === 1 || ROMANO.test(palabra)) return palabra;
  const minuscula = palabra.toLocaleLowerCase("es");
  if (minuscula === "av" || minuscula === "av.") return "Av.";
  if (anterior !== undefined && CONECTORES.has(minuscula)) return minuscula;
  if (ARTICULOS.has(minuscula) && (anterior === "de" || anterior === "del")) return minuscula;
  return conMayusculaInicial(palabra);
}

/** Solo cambia la calle escrita toda en mayúsculas: si ya tiene minúsculas, se respeta. */
function calleLegible(calle: string): string {
  if (calle !== calle.toLocaleUpperCase("es")) return calle;
  const palabras = calle.split(/\s+/).filter(Boolean);
  return palabras.map((palabra, i) => palabraLegible(palabra, palabras[i - 1]?.toLocaleLowerCase("es"))).join(" ");
}

/**
 * La dirección del local como se lee en el Perú: «Av. Honorio Delgado Mz Q Lt 10, Trujillo,
 * La Libertad». No cambia el dato guardado y no repite el distrito si es igual a la provincia.
 */
export function direccionLegible(direccion: string): string {
  const [calle, ...lugar] = direccion.split(",").map((parte) => parte.trim());
  const sinRepetir = lugar.filter((parte, i) => parte.toLocaleLowerCase("es") !== lugar[i - 1]?.toLocaleLowerCase("es"));
  return [calleLegible(calle), ...sinRepetir].join(", ");
}
