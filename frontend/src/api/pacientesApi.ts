import axiosClient from './axiosClient';
import type { Page } from '@/types/usuario.types';
import type {
    PacienteLista,
    PacienteDetalle,
    NuevoPacienteMostradorRequest,
    CodigoDeActivacion,
    ActualizarPerfilPacienteRequest,
} from '@/types/paciente.types';

export const pacientesApi = {
    // Los pacientes activos, por nombre y, si dos se llaman igual, por id, como los médicos (BUG-07). La página
    // empieza en 0, como en Spring. Con texto en buscar, solo los que coinciden: si son números, por el comienzo
    // del DNI, y si no, por una parte del nombre (docs/adr/0018). Sin texto, axios no envía el parámetro.
    listar: async (pagina = 0, buscar = '', size = 10): Promise<Page<PacienteLista>> => {
        const { data } = await axiosClient.get<Page<PacienteLista>>('/pacientes', {
            params: { page: pagina, size, sort: 'nombre,id', buscar: buscar.trim() || undefined },
        });
        return data;
    },

    // La ficha de un paciente activo.
    detallar: async (id: number): Promise<PacienteDetalle> => {
        const { data } = await axiosClient.get<PacienteDetalle>(`/pacientes/${id}`);
        return data;
    },

    // «Mi perfil» (docs/adr/0017): la ficha del paciente que inició sesión. La ruta no lleva id: el backend sabe
    // quién es por el token.
    miPerfil: async (): Promise<PacienteDetalle> => {
        const { data } = await axiosClient.get<PacienteDetalle>('/pacientes/me');
        return data;
    },

    // Lo que el paciente corrige ahí, su teléfono y su dirección. Devuelve su ficha ya corregida.
    actualizarPerfil: async (payload: ActualizarPerfilPacienteRequest): Promise<PacienteDetalle> => {
        const { data } = await axiosClient.put<PacienteDetalle>('/pacientes/me', payload);
        return data;
    },

    // La fecha de nacimiento de quien se registró antes de que se pidiera (docs/adr/0019), como AAAA-MM-DD. Se
    // completa una sola vez: si ya tiene otra, el backend responde 400. Devuelve la ficha, ya con la fecha.
    completarFechaDeNacimiento: async (fechaNacimiento: string): Promise<PacienteDetalle> => {
        const { data } = await axiosClient.put<PacienteDetalle>('/pacientes/me/fecha-nacimiento', { fechaNacimiento });
        return data;
    },

    // Alta por mostrador: crea la ficha del paciente sin cuenta web y la devuelve.
    registrarEnMostrador: async (payload: NuevoPacienteMostradorRequest): Promise<PacienteDetalle> => {
        const { data } = await axiosClient.post<PacienteDetalle>('/pacientes/registro-staff', payload);
        return data;
    },

    // El código con el que un paciente de mostrador activa su cuenta web (BUG-11). El backend lo muestra solo en
    // esta respuesta, y generar otro reemplaza al anterior.
    generarCodigoDeActivacion: async (id: number): Promise<CodigoDeActivacion> => {
        const { data } = await axiosClient.post<CodigoDeActivacion>(`/pacientes/${id}/codigo-activacion`);
        return data;
    },

    // Corrige el correo de un paciente que todavía no tiene cuenta web (docs/adr/0012) y devuelve su ficha. Si ya la
    // tiene, el backend responde 400: ese correo es el de su cuenta.
    corregirCorreo: async (id: number, email: string): Promise<PacienteDetalle> => {
        const { data } = await axiosClient.put<PacienteDetalle>(`/pacientes/${id}/correo`, { email });
        return data;
    },
};
