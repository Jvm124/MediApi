import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appointmentsApi } from '@/api/appointmentsApi';
import axiosClient from '@/api/axiosClient';

// El cliente HTTP es simulado: la prueba mira a qué dirección llama, sin backend.
vi.mock('@/api/axiosClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

// Las direcciones que usa la agenda del médico deben ser las de ConsultaController (docs/adr/0020).
describe('appointmentsApi, en la agenda del médico', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(axiosClient.post).mockResolvedValue({ data: {} });
    });

    it('«Marcar atendida» es un POST a /consultas/{id}/atender', async () => {
        await appointmentsApi.atender(10);

        expect(axiosClient.post).toHaveBeenCalledWith('/consultas/10/atender', {});
    });

    it('«No asistió» es un POST a /consultas/{id}/no-asistio', async () => {
        await appointmentsApi.marcarNoAsistio(10);

        expect(axiosClient.post).toHaveBeenCalledWith('/consultas/10/no-asistio', {});
    });

    // El médico no cancela: pide la cancelación, con su motivo (docs/adr/0021).
    it('«Pedir cancelación» es un POST a /consultas/{id}/pedir-cancelacion, con el motivo', async () => {
        await appointmentsApi.pedirCancelacion(10, 'Tengo una cirugía de emergencia');

        expect(axiosClient.post).toHaveBeenCalledWith('/consultas/10/pedir-cancelacion', {
            motivo: 'Tengo una cirugía de emergencia',
        });
    });
});
