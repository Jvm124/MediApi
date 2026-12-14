import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelacionesApi } from '@/api/cancelacionesApi';
import axiosClient from '@/api/axiosClient';

// El cliente HTTP es simulado: la prueba mira a qué dirección llama, sin backend.
vi.mock('@/api/axiosClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

// Las direcciones deben ser las de SolicitudDeCancelacionController (docs/adr/0021).
describe('cancelacionesApi', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(axiosClient.get).mockResolvedValue({ data: {} });
        vi.mocked(axiosClient.post).mockResolvedValue({ data: {} });
    });

    it('los pedidos por responder son un GET a /solicitudes-cancelacion/pendientes', async () => {
        await cancelacionesApi.pendientes();

        expect(axiosClient.get).toHaveBeenCalledWith('/solicitudes-cancelacion/pendientes');
    });

    it('los respondidos piden la página que se ve', async () => {
        await cancelacionesApi.respondidas(2);

        expect(axiosClient.get).toHaveBeenCalledWith('/solicitudes-cancelacion/respondidas', { params: { page: 2 } });
    });

    it('aprobar es un POST a /solicitudes-cancelacion/{id}/aprobar', async () => {
        await cancelacionesApi.aprobar(5);

        expect(axiosClient.post).toHaveBeenCalledWith('/solicitudes-cancelacion/5/aprobar', {});
    });

    it('rechazar lleva la respuesta en el cuerpo', async () => {
        await cancelacionesApi.rechazar(5, 'No hay otro cardiólogo ese día');

        expect(axiosClient.post).toHaveBeenCalledWith('/solicitudes-cancelacion/5/rechazar', {
            respuesta: 'No hay otro cardiólogo ese día',
        });
    });
});
