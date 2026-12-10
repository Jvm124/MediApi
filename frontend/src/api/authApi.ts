import axiosClient from './axiosClient';
import type {
    LoginRequest,
    AuthResponse,
    User,
    DatosDireccion,
    ActivarCuentaRequest,
    CuentaActivada,
} from '@/types/auth.types';

export const authApi = {
    login: async (data: LoginRequest): Promise<AuthResponse> => {
        const response = await axiosClient.post<AuthResponse>('/login', data);
        return response.data;
    },
    registrarPaciente: async (data: {
        nombre: string;
        email: string;
        telefono: string;
        documento: string;
        fechaNacimiento: string;
        direccion: DatosDireccion;
        contrasenia: string;
    }): Promise<void> => {
        await axiosClient.post('/pacientes', data);
    },
    // El paciente registrado en recepción activa su cuenta web con el código que le dieron allí (BUG-11). Devuelve
    // el correo con el que inicia sesión.
    activarCuenta: async (data: ActivarCuentaRequest): Promise<CuentaActivada> => {
        const response = await axiosClient.post<CuentaActivada>('/pacientes/activar-cuenta', data);
        return response.data;
    },


    getMe: async (): Promise<User> => {
        const { data } = await axiosClient.get<User>('/usuarios/me');
        return data;
    },
    logout: async (): Promise<void> => {
        return Promise.resolve();
    },
};