import type { CanalDelCodigo } from '../dominio/vinculacion';

export const VINCULACIONES = Symbol('VINCULACIONES');
export const ENTREGA_DEL_CODIGO = Symbol('ENTREGA_DEL_CODIGO');

export interface EstadoDeVinculacion {
  estado: 'POR_VERIFICAR' | 'EN_RECEPCION' | 'POR_CODIGO' | 'VINCULADA';
  sugerir: boolean;
  usarWhatsapp: boolean;
  usarCorreo: boolean;
  codigoPendiente?: CanalDelCodigo;
}

export const CONTACTOS_AUTORIZABLES = [
  'NINGUNO',
  'WHATSAPP',
  'CORREO',
  'AMBOS',
] as const;

export interface PedidoEnRecepcion {
  clave: string;
  tipoDocumento: string;
  numeroDocumento: string;
  contacto: (typeof CONTACTOS_AUTORIZABLES)[number];
}

export interface Vinculaciones {
  estado(cuentaId: number, ahora: Date): Promise<EstadoDeVinculacion>;
  abrir(cuentaId: number, clave: string, ahora: Date): Promise<void>;
  autorizar(
    datos: PedidoEnRecepcion,
    personalId: number,
    ahora: Date,
  ): Promise<void>;
  emitir(datos: {
    cuentaId: number;
    canal: CanalDelCodigo;
    contacto: string;
    codigo: string;
    ahora: Date;
  }): Promise<string>;
  invalidarCodigo(cuentaId: number, codigo: string): Promise<void>;
  confirmar(cuentaId: number, codigo: string, ahora: Date): Promise<boolean>;
}

export interface EntregaDelCodigo {
  enviar(canal: CanalDelCodigo, destino: string, codigo: string): Promise<void>;
}
