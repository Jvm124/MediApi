export type Especialidad = 'ORTOPEDIA' | 'CARDIOLOGIA' | 'GINECOLOGIA' | 'DERMATOLOGIA';

export interface Direccion {
    calle: string;
    // Opcionales: el backend los manda en null si no se guardaron.
    numero?: string | null;
    complemento?: string | null;
    barrio: string;
    ciudad: string;
    codigo_postal: string;
    estado: string;
}

export interface MedicoLista {
    id: number;
    nombre: string;
    email: string;
    documento: string;
    especialidad: Especialidad;
}

export interface MedicoDetalle {
    id: number;
    nombre: string;
    email: string;
    telefono: string;
    documento: string;
    especialidad: Especialidad;
    direccion: Direccion;
}

export interface NuevoMedicoRequest {
    nombre: string;
    email: string;
    telefono: string;
    documento: string;
    especialidad: Especialidad;
    contrasenia: string;
    direccion: Direccion;
}

// Lo que enviamos a PUT /medicos/{id} (DatosActualizarMedico): toda la ficha, menos el DNI y el correo, que van con
// su identidad y con su cuenta (docs/adr/0022).
export interface ActualizarMedicoRequest {
    nombre: string;
    telefono: string;
    especialidad: Especialidad;
    direccion: Direccion;
}

export interface ActualizarPerfilRequest {
    telefono?: string;
    direccion?: Direccion;
}
