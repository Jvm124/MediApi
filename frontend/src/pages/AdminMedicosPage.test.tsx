import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminMedicosPage from '@/pages/AdminMedicosPage';
import { medicosApi } from '@/api/medicosApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/medicosApi', () => ({ medicosApi: { listar: vi.fn(), registrar: vi.fn(), eliminar: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

describe('AdminMedicosPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR')));
        vi.mocked(medicosApi.listar).mockResolvedValue({
            content: [
                { id: 5, nombre: 'Ana Torres', email: 'ana.torres@ejemplo.com', documento: '40123456',
                    especialidad: 'CARDIOLOGIA' },
                { id: 7, nombre: 'Rosa Quispe', email: 'rosa.quispe@ejemplo.com', documento: '41234567',
                    especialidad: 'DERMATOLOGIA' },
            ],
            totalElements: 2,
            totalPages: 1,
            number: 0,
            size: 10,
        });
    });

    // Hallazgo 12 de la prueba con Docker: no había pantalla para editar un médico (docs/adr/0022).
    it('cada médico de la lista tiene «Editar», que lleva a su página', async () => {
        render(
            <MemoryRouter>
                <AdminMedicosPage />
            </MemoryRouter>
        );

        // La tabla (pantallas anchas) y las tarjetas (angostas) tienen el mismo enlace.
        const deAna = await screen.findAllByRole('link', { name: 'Editar a Ana Torres' });
        expect(deAna).toHaveLength(2);
        deAna.forEach((enlace) => expect(enlace).toHaveAttribute('href', '/admin/medicos/5'));
        expect(screen.getAllByRole('link', { name: 'Editar a Rosa Quispe' })[0]).toHaveAttribute(
            'href',
            '/admin/medicos/7'
        );
    });
});
