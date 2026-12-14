import { useState, useEffect, startTransition, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '@/api/authApi';
import { tokenStorage } from '@/utils/tokenStorage';
import type { User, LoginRequest, RegisterRequest } from '@/types/auth.types';
import { AuthContext } from './AuthContext';

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
    // AuthProvider está dentro de BrowserRouter (ver main.tsx), así que puede navegar.
    const navigate = useNavigate();
    const [user, setUser] = useState<User | null>(null);
    // El estado inicial ya depende de si hay token: si no hay, no hay nada que cargar.
    const [loading, setLoading] = useState(() => tokenStorage.get() !== null);

    useEffect(() => {
        const token = tokenStorage.get();
        if (!token) {
            return;
        }
        authApi.getMe()
            .then(setUser)
            .catch(() => {
                tokenStorage.remove();
                setUser(null);
            })
            .finally(() => setLoading(false));
    }, []);

    const register = async (data: RegisterRequest): Promise<User> => {
        await authApi.registrarPaciente({
            nombre: data.nombreCompleto,
            email: data.email,
            telefono: data.telefono,
            documento: data.dni,
            fechaNacimiento: data.fechaNacimiento,
            direccion: data.direccion,
            contrasenia: data.password,
        });
        return login({ correo: data.email, contrasenia: data.password });
    };

    const login = async (credentials: LoginRequest): Promise<User> => {
        const { token } = await authApi.login(credentials);
        tokenStorage.set(token);
        const usuario = await authApi.getMe();
        setUser(usuario);
        return usuario;
    };

    // Cierra la sesión y lleva a la portada (BUG-12). React Router navega dentro de una transición de React,
    // que se pinta después de lo urgente. Si setUser(null) fuera aparte, React pintaría antes la página privada
    // sin usuario, y ProtectedRoute mandaría al login. En la misma transición, las dos cosas se pintan juntas.
    const logout = async () => {
        try {
            await authApi.logout();
        } catch {
            /* ignore */
        } finally {
            tokenStorage.remove();
            startTransition(() => {
                setUser(null);
                navigate('/');
            });
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, isAuthenticated: !!user, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
