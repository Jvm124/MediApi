import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminMedicosPage from '@/pages/AdminMedicosPage';
import { medicosApi } from '@/api/medicosApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { MedicoLista } from '@/types/medico.types';
import type { Page } from '@/types/usuario.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/medicosApi', () => ({ medicosApi: { listar: vi.fn(), registrar: vi.fn(), eliminar: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const ANA: MedicoLista = {
    id: 5,
    nombre: 'Ana Torres',
    email: 'ana.torres@ejemplo.com',
    documento: '40123456',
    especialidad: 'CARDIOLOGIA',
};
const ROSA: MedicoLista = {
    id: 7,
    nombre: 'Rosa Quispe',
    email: 'rosa.quispe@ejemplo.com',
    documento: '41234567',
    especialidad: 'DERMATOLOGIA',
};

// Una página de la lista, como la responde GET /medicos (docs/adr/0023).
const pagina = (
    content: MedicoLista[],
    number: number,
    totalPages: number,
    totalElements: number
): Page<MedicoLista> => ({
    content,
    page: { size: 10, number, totalElements, totalPages },
});

const mostrar = () =>
    render(
        <MemoryRouter>
            <AdminMedicosPage />
        </MemoryRouter>
    );

describe('AdminMedicosPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR')));
        vi.mocked(medicosApi.listar).mockResolvedValue(pagina([ANA, ROSA], 0, 1, 2));
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // Hallazgo 12 de la prueba con Docker: no había pantalla para editar un médico (docs/adr/0022).
    it('cada médico de la lista tiene «Editar», que lleva a su página', async () => {
        mostrar();

        // La tabla (pantallas anchas) y las tarjetas (angostas) tienen el mismo enlace.
        const deAna = await screen.findAllByRole('link', { name: 'Editar a Ana Torres' });
        expect(deAna).toHaveLength(2);
        deAna.forEach((enlace) => expect(enlace).toHaveAttribute('href', '/admin/medicos/5'));
        expect(screen.getAllByRole('link', { name: 'Editar a Rosa Quispe' })[0]).toHaveAttribute(
            'href',
            '/admin/medicos/7'
        );
    });

    // La lista solo muestra a los activos: al dar de baja al único médico de la última página, esa página queda
    // vacía. Entonces la lista pide la anterior, que ahora es la última, en vez de quedarse en una página sin nadie.
    it('si la página que se veía queda vacía al dar de baja, muestra la última que queda', async () => {
        const user = userEvent.setup();
        const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
        vi.mocked(medicosApi.eliminar).mockResolvedValue(undefined);
        vi.mocked(medicosApi.listar)
            .mockResolvedValueOnce(pagina([ANA], 0, 2, 11))
            .mockResolvedValueOnce(pagina([ROSA], 1, 2, 11))
            .mockResolvedValueOnce(pagina([], 1, 1, 10))
            .mockResolvedValueOnce(pagina([ANA], 0, 1, 10));
        mostrar();

        await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
        await screen.findAllByText('Rosa Quispe');
        await user.click(screen.getAllByRole('button', { name: 'Dar de baja' })[0]);

        expect(await screen.findByText('10 en total')).toBeInTheDocument();
        expect(screen.getAllByText('Ana Torres').length).toBeGreaterThan(0);
        expect(screen.queryByText('Rosa Quispe')).not.toBeInTheDocument();
        expect(confirmar).toHaveBeenCalledWith('¿Dar de baja a Rosa Quispe? Sus consultas futuras se cancelan.');
        expect(medicosApi.eliminar).toHaveBeenCalledWith(7);
        // Vuelve a pedir la página que se veía (la segunda, número 1) y, como llegó vacía, la última que queda.
        expect(vi.mocked(medicosApi.listar).mock.calls.map(([numero]) => numero)).toEqual([0, 1, 1, 0]);
    });
});
