import axiosClient from './axiosClient';
import type { SolicitudDeCancelacion } from '@/types/cancelacion.types';
import type { Page } from '@/types/usuario.types';

// Los pedidos de cancelación de los médicos, que responde el administrador (docs/adr/0021). El médico los hace con
// appointmentsApi.pedirCancelacion.
export const cancelacionesApi = {
    // Las que esperan respuesta, de la más antigua a la más nueva.
    pendientes: async (): Promise<SolicitudDeCancelacion[]> => {
        const { data } = await axiosClient.get<SolicitudDeCancelacion[]>('/solicitudes-cancelacion/pendientes');
        return data;
    },

    // Las ya respondidas, de la última respuesta a la primera, de 10 en 10.
    respondidas: async (pagina = 0): Promise<Page<SolicitudDeCancelacion>> => {
        const { data } = await axiosClient.get<Page<SolicitudDeCancelacion>>('/solicitudes-cancelacion/respondidas', {
            params: { page: pagina },
        });
        return data;
    },

    // Aprobar cancela la consulta. Es un POST, como cancelar: nada se borra.
    aprobar: async (id: number): Promise<SolicitudDeCancelacion> => {
        const { data } = await axiosClient.post<SolicitudDeCancelacion>(`/solicitudes-cancelacion/${id}/aprobar`, {});
        return data;
    },

    // La respuesta es obligatoria: el médico la ve en su agenda.
    rechazar: async (id: number, respuesta: string): Promise<SolicitudDeCancelacion> => {
        const { data } = await axiosClient.post<SolicitudDeCancelacion>(`/solicitudes-cancelacion/${id}/rechazar`, {
            respuesta,
        });
        return data;
    },
};
