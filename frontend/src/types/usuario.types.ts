export type Rol = 'ADMINISTRADOR' | 'RECEPCIONISTA' | 'MEDICO' | 'PACIENTE';

export type EstadoUsuario = 'ACTIVO' | 'SUSPENDIDO' | 'BAJA';

// Coincide con DatosListaUsuario del backend
export interface UsuarioLista {
    id: number;
    correo: string;
    rol: Rol;
    estado: EstadoUsuario;
}

// Lo que enviamos a POST /usuarios (DatosRegistroUsuario)
export interface NuevoUsuarioRequest {
    correo: string;
    contrasenia: string;
    rol: Rol;
}

// Una página de una lista, como la manda el backend: el PagedModel de Spring Data (docs/adr/0023). La lista va en
// content, y el tamaño, el número y los totales, aparte, en page.
export interface Page<T> {
    content: T[];
    page: {
        size: number;
        number: number; // la página que se ve, empezando en 0
        totalElements: number;
        totalPages: number;
    };
}
