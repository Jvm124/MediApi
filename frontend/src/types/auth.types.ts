import type { Rol } from '@/types/usuario.types';

export interface User {
    id: number;
    nombreCompleto: string;
    correo: string;
    dni: string;
    telefono: string;
    // La misma lista de roles que el resto del frontend. Antes aquí había otra, sin RECEPCIONISTA (BUG-04).
    rol: Rol;
}

export interface LoginRequest {
    correo: string;
    contrasenia: string;
}

export interface DatosDireccion {
    calle: string;
    // Opcionales: el backend los manda en null si no se guardaron.
    numero?: string | null;
    complemento?: string | null;
    barrio: string;
    ciudad: string;
    codigo_postal: string;
    estado: string;
}

export interface RegisterRequest {
    nombreCompleto: string;
    dni: string;
    // AAAA-MM-DD, como la da el calendario (docs/adr/0019).
    fechaNacimiento: string;
    telefono: string;
    email: string;
    password: string;
    direccion: DatosDireccion;
}

// Activar la cuenta web de un paciente registrado en recepción (BUG-11): su DNI, el código que le dieron allí y la
// contraseña que elige. El backend responde con el correo de su ficha, que es con el que inicia sesión.
export interface ActivarCuentaRequest {
    documento: string;
    codigo: string;
    contrasenia: string;
}

export interface CuentaActivada {
    correo: string;
}

export interface ReservarRequest {
    medico: number;
    paciente: number;
    fecha: Date;
}
// CAMBIO IMPORTANTE:
// Tu backend NO devuelve un objeto "user", devuelve el token y el rol como texto:
//   { "token": "...", "rol": "PACIENTE" }
// Así que la respuesta se declara con esa forma real.
//
// ⚠️ VERIFICA en el navegador (F12 → Network → clic en la petición "login"
//    → pestaña "Response") que los campos se llamen EXACTAMENTE "token" y "rol".
//    Si tu backend los nombra distinto (por ejemplo "tokenJWT"), cambia los
//    nombres aquí para que coincidan.
export interface AuthResponse {
    token: string;
    rol: User['rol'];
}
