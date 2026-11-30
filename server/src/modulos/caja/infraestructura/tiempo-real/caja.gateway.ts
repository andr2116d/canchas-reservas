import {
  Inject,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import {
  type OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import type { EscuchaDeCanal } from '../../../../compartido/infraestructura/tiempo-real/postgres-escucha';
import { RUTA_DEL_TIEMPO_REAL } from '../../../../compartido/infraestructura/tiempo-real/ruta-del-tiempo-real';
import {
  leerTokenDeCabecera,
  ValidarSesionUseCase,
} from '../../../sesiones/api-sesiones';
import { puedeAcceder } from '../../../sesiones/dominio/permisos-de-sesion';
import { EVENTO_DE_CORRECCION } from '../../dominio/aviso-de-correccion';

export const ESCUCHA_DE_CORRECCIONES = Symbol('ESCUCHA_DE_CORRECCIONES');
const SALA_DE_ADMINISTRACION = 'administracion-de-caja';

@WebSocketGateway({
  namespace: 'caja',
  path: RUTA_DEL_TIEMPO_REAL,
  serveClient: false,
  addTrailingSlash: false,
  maxHttpBufferSize: 1024,
  cors: { origin: false },
})
export class CajaGateway
  implements OnGatewayConnection, OnApplicationBootstrap, OnModuleDestroy
{
  @WebSocketServer()
  private readonly canal?: Namespace;

  constructor(
    private readonly validarSesion: ValidarSesionUseCase,
    @Inject(ESCUCHA_DE_CORRECCIONES) private readonly escucha: EscuchaDeCanal,
  ) {}

  async handleConnection(socket: Socket): Promise<void> {
    const token = leerTokenDeCabecera(socket.handshake.headers.cookie);
    const sesion = await this.validarSesion.ejecutar(token, () => false);
    if (!sesion || !puedeAcceder(sesion, 'caja:administrar')) {
      socket.disconnect();
      return;
    }
    await socket.join(SALA_DE_ADMINISTRACION);
  }

  onApplicationBootstrap(): Promise<void> {
    return this.escucha.escuchar((contenido) => {
      if (contenido === EVENTO_DE_CORRECCION)
        this.canal?.to(SALA_DE_ADMINISTRACION).emit(EVENTO_DE_CORRECCION);
    });
  }

  onModuleDestroy(): Promise<void> {
    return this.escucha.dejarDeEscuchar();
  }
}
