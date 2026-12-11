import { Celular } from '../../../compartido/dominio/celular.value-object';
import { NombrePersona } from '../../../compartido/dominio/nombre-persona.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { FechaNacimiento } from '../../usuarios/api-usuarios';

export interface DatosDeInvitado {
  nombres: string;
  apellidos: string;
  celular: string;
  fechaNacimiento: string;
}

export function validarDatosDeInvitado(datos: DatosDeInvitado, ahora: Date) {
  return validarCampos({
    nombres: () => NombrePersona.crear(datos.nombres, 'nombres'),
    apellidos: () => NombrePersona.crear(datos.apellidos, 'apellidos'),
    celular: () => Celular.crear(datos.celular),
    fechaNacimiento: () => FechaNacimiento.crear(datos.fechaNacimiento, ahora),
  });
}
