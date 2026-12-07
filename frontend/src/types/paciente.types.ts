import type { DatosDireccion } from '@/types/auth.types';

// Coincide con DatosListaPaciente del backend (GET /pacientes).
export interface PacienteLista {
    id: number;
    nombre: string;
    email: string;
    telefono: string;
    // Si ya puede entrar a la web. Si no, recepción le puede dar el código para activar su cuenta (BUG-11).
    tieneCuentaWeb: boolean;
}

// Coincide con DatosDetallePaciente del backend (GET /pacientes/{id}), sin la dirección, que aquí no se usa.
export interface PacienteDetalle {
    id: number;
    nombre: string;
    email: string;
    telefono: string;
    documento: string;
}

// Lo que enviamos a POST /pacientes/registro-staff (DatosRegistroPacientePorStaff): el alta por mostrador,
// que crea la ficha del paciente sin cuenta web.
export interface NuevoPacienteMostradorRequest {
    nombre: string;
    documento: string;
    telefono: string;
    email: string;
    direccion: DatosDireccion;
}

// Coincide con DatosCodigoDeActivacion del backend (POST /pacientes/{id}/codigo-activacion, BUG-11): el código con
// el que un paciente de mostrador activa su cuenta web, el correo con el que entrará y hasta cuándo sirve, en hora
// de Lima y sin zona (por ejemplo, "2026-12-12T10:00:00").
export interface CodigoDeActivacion {
    codigo: string;
    correo: string;
    vence: string;
}
