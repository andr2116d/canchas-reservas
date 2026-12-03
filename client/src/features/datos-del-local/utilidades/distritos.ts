/** Los 11 distritos de la provincia de Trujillo, con el valor que entiende el server. */
export const DISTRITOS_DE_TRUJILLO = [
  { valor: "TRUJILLO", texto: "Trujillo" },
  { valor: "EL_PORVENIR", texto: "El Porvenir" },
  { valor: "FLORENCIA_DE_MORA", texto: "Florencia de Mora" },
  { valor: "HUANCHACO", texto: "Huanchaco" },
  { valor: "LA_ESPERANZA", texto: "La Esperanza" },
  { valor: "LAREDO", texto: "Laredo" },
  { valor: "MOCHE", texto: "Moche" },
  { valor: "POROTO", texto: "Poroto" },
  { valor: "SALAVERRY", texto: "Salaverry" },
  { valor: "SIMBAL", texto: "Simbal" },
  { valor: "VICTOR_LARCO_HERRERA", texto: "Víctor Larco Herrera" },
] as const;

export type Distrito = (typeof DISTRITOS_DE_TRUJILLO)[number]["valor"];
