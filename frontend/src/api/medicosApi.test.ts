import { beforeEach, describe, expect, it, vi } from 'vitest';
import { medicosApi } from '@/api/medicosApi';
import axiosClient from '@/api/axiosClient';
import type { ActualizarMedicoRequest } from '@/types/medico.types';

// El cliente HTTP es simulado: la prueba mira a qué dirección llama, sin backend.
vi.mock('@/api/axiosClient', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

// Las direcciones deben ser las de MedicoController.
describe('medicosApi', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(axiosClient.get).mockResolvedValue({ data: {} });
        vi.mocked(axiosClient.put).mockResolvedValue({ data: {} });
    });

    it('los datos de un médico son un GET a /medicos/{id}', async () => {
        await medicosApi.detallar(5);

        expect(axiosClient.get).toHaveBeenCalledWith('/medicos/5');
    });

    // Editar un médico (docs/adr/0022): la ficha completa, menos el DNI y el correo.
    it('editar a un médico es un PUT a /medicos/{id}, con la ficha en el cuerpo', async () => {
        const ficha: ActualizarMedicoRequest = {
            nombre: 'Ana Torres Ríos',
            telefono: '912345678',
            especialidad: 'CARDIOLOGIA',
            direccion: { calle: 'Jr. Huallaga', barrio: 'Cercado de Lima', ciudad: 'Lima', codigo_postal: '15001',
                estado: 'Lima' },
        };

        await medicosApi.actualizar(5, ficha);

        expect(axiosClient.put).toHaveBeenCalledWith('/medicos/5', ficha);
    });
});
