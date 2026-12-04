import type { WhatsappPorEnviar } from '../../../src/modulos/mensajes-al-jugador/aplicacion/enviador-de-whatsapp.port';
import type {
  HechoPorContar,
  MensajesAlJugador,
  ResultadoDelWhatsapp,
  WhatsappEnCola,
} from '../../../src/modulos/mensajes-al-jugador/aplicacion/mensajes-al-jugador.port';

interface EnLaBandeja extends WhatsappEnCola {
  estado: 'PENDIENTE' | 'ENVIADO';
  ultimoError: string | null;
}

/** Los hechos y la bandeja de WhatsApp en memoria, con la clave única como la base. */
export class MensajesAlJugadorEnMemoria implements MensajesAlJugador {
  readonly anotados = new Set<string>();
  readonly bandeja: EnLaBandeja[] = [];

  constructor(private readonly hechos: HechoPorContar[]) {}

  hechosPorContar() {
    return Promise.resolve(
      this.hechos.filter(({ clave }) => !this.anotados.has(clave)),
    );
  }

  anotar(hecho: HechoPorContar, whatsapp: WhatsappPorEnviar | null) {
    if (this.anotados.has(hecho.clave)) return Promise.resolve(false);
    this.anotados.add(hecho.clave);
    if (whatsapp)
      this.bandeja.push({
        ...whatsapp,
        id: this.bandeja.length + 1,
        intentos: 0,
        estado: 'PENDIENTE',
        ultimoError: null,
      });
    return Promise.resolve(true);
  }

  async conElSiguienteWhatsapp(
    hacer: (whatsapp: WhatsappEnCola) => Promise<ResultadoDelWhatsapp>,
  ) {
    const siguiente = this.bandeja.find(
      ({ estado, intentos }) => estado === 'PENDIENTE' && intentos === 0,
    );
    if (!siguiente) return undefined;
    const resultado = await hacer(siguiente);
    siguiente.intentos += 1;
    if (resultado.enviado) siguiente.estado = 'ENVIADO';
    else siguiente.ultimoError = resultado.error;
    return resultado;
  }
}

/** La confirmación de la reserva 7K3Q9X de Ana, que aceptó WhatsApp. */
export const unHechoPorContar = (
  cambios: Partial<HechoPorContar> = {},
): HechoPorContar => ({
  clave: 'aviso:1',
  tipo: 'RESERVA_CONFIRMADA',
  titularId: 7,
  nombre: 'Ana',
  reserva: {
    codigo: '7K3Q9X',
    cancha: 'Cancha 1',
    inicio: new Date('2026-12-06T00:00:00Z'),
    venceEn: null,
  },
  detalle: null,
  destinatario: { correo: 'ana@correo.pe', whatsapp: '51987654321' },
  ...cambios,
});
