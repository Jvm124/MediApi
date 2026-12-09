import { vi } from 'vitest';
import type { User } from '@/types/auth.types';
import type { Rol } from '@/types/usuario.types';

// Lo que devuelve useAuth() en las pruebas, sin AuthProvider ni backend. Se usa con
//     vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
//     vi.mocked(useAuth).mockReturnValue(sesion(...));
// Sin usuario no hay sesión, y con cargando todavía se está revisando el token guardado.
export const sesion = (user: User | null, cargando = false) => ({
    user,
    loading: cargando,
    isAuthenticated: user !== null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
});

// Una cuenta de prueba. El administrador y recepción no tienen nombre: el backend les manda ''.
export const cuenta = (rol: Rol, nombreCompleto = '', correo = 'cuenta@ejemplo.com'): User => ({
    id: 1,
    nombreCompleto,
    correo,
    dni: '',
    telefono: '',
    rol,
});
