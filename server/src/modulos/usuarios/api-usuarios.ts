// Piezas del módulo de usuarios que otros módulos reutilizan.
export { FechaNacimiento } from './dominio/fecha-nacimiento.value-object';
export {
  type ClienteDeRecepcion,
  ClientesDeRecepcionUseCase,
} from './aplicacion/clientes-de-recepcion.use-case';
export { BuscarClienteDto } from './infraestructura/http/buscar-cliente.dto';
export { UsuariosModule } from './usuarios.module';
