import { Monto } from '../../../compartido/dominio/monto.value-object';

// El IGV es 18 % y el precio que ve el jugador ya lo incluye (marco legal §5.1).
const TASA_DEL_IGV = 18;

export interface DesgloseDelIgv {
  valorDeVenta: Monto;
  igv: Monto;
  total: Monto;
}

/** Separa del total con IGV incluido el valor de venta (redondeado a céntimos) y el IGV que queda. */
export function desglosarIgv(total: Monto): DesgloseDelIgv {
  const valor = Math.round((total.centimos * 100) / (100 + TASA_DEL_IGV));
  return {
    valorDeVenta: Monto.desdeCentimos(valor),
    igv: Monto.desdeCentimos(total.centimos - valor),
    total,
  };
}

const UNIDADES = [
  '',
  'UNO',
  'DOS',
  'TRES',
  'CUATRO',
  'CINCO',
  'SEIS',
  'SIETE',
  'OCHO',
  'NUEVE',
];
const DIEZ_A_VEINTINUEVE = [
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
  'VEINTE',
  'VEINTIUNO',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
];
const DECENAS = [
  '',
  '',
  '',
  'TREINTA',
  'CUARENTA',
  'CINCUENTA',
  'SESENTA',
  'SETENTA',
  'OCHENTA',
  'NOVENTA',
];
const CENTENAS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
];

function hastaNoventaYNueve(n: number): string {
  if (n < 10) return UNIDADES[n];
  if (n < 30) return DIEZ_A_VEINTINUEVE[n - 10];
  const unidad = n % 10;
  return unidad
    ? `${DECENAS[Math.floor(n / 10)]} Y ${UNIDADES[unidad]}`
    : DECENAS[n / 10];
}

function hastaNovecientos(n: number): string {
  if (n === 100) return 'CIEN';
  const resto = hastaNoventaYNueve(n % 100);
  return [CENTENAS[Math.floor(n / 100)], resto].filter(Boolean).join(' ');
}

function enLetras(n: number): string {
  if (n === 0) return 'CERO';
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const partes = [
    millones === 1
      ? 'UN MILLÓN'
      : millones > 1
        ? `${enLetras(millones)} MILLONES`
        : '',
    miles === 1 ? 'MIL' : miles > 1 ? `${hastaNovecientos(miles)} MIL` : '',
    hastaNovecientos(n % 1000),
  ];
  return partes.filter(Boolean).join(' ');
}

/** El importe en letras, como lo lleva el comprobante (leyenda 1000 del catálogo 52 de SUNAT). */
export function montoEnLetras(monto: Monto): string {
  const soles = Math.floor(monto.centimos / 100);
  const centimos = String(monto.centimos % 100).padStart(2, '0');
  return `${enLetras(soles)} CON ${centimos}/100 SOLES`;
}
