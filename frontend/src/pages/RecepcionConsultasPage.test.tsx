import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecepcionConsultasPage from '@/pages/RecepcionConsultasPage';
import { appointmentsApi } from '@/api/appointmentsApi';
import { pacientesApi } from '@/api/pacientesApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { PacienteDetalle } from '@/types/paciente.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/appointmentsApi', () => ({
    appointmentsApi: { getConsultasDePaciente: vi.fn(), cancelar: vi.fn() },
}));
vi.mock('@/api/pacientesApi', () => ({ pacientesApi: { detallar: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const PACIENTE: PacienteDetalle = {
    id: 7,
    nombre: 'Luis Pérez',
    email: 'luis.perez@ejemplo.com',
    telefono: '987654321',
    documento: '41234567',
    fechaNacimiento: '1990-03-12',
    direccion: { calle: 'Calle 1', barrio: 'Centro', ciudad: 'Lima', codigo_postal: '15001', estado: 'Lima' },
};

const dibujar = () => {
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('RECEPCIONISTA')));
    vi.mocked(pacientesApi.detallar).mockResolvedValue(PACIENTE);
    vi.mocked(appointmentsApi.getConsultasDePaciente).mockResolvedValue([
        {
            id: 10,
            idMedico: 3,
            medicoNombre: 'Ana Torres',
            especialidad: 'CARDIOLOGIA',
            idPaciente: 7,
            fecha: '2026-12-15T13:00:00',
            estado: 'PROGRAMADA',
        },
    ]);
    render(
        <MemoryRouter initialEntries={['/recepcion/consultas/7']}>
            <Routes>
                <Route path="/recepcion/consultas/:idPaciente" element={<RecepcionConsultasPage />} />
            </Routes>
        </MemoryRouter>
    );
};

describe('RecepcionConsultasPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // «El médico canceló» ya no se elige: el médico pide la cancelación desde su agenda, y la aprueba un
    // administrador (docs/adr/0021).
    it('recepción cancela con «El paciente desistió» u «Otro motivo», no con «El médico canceló»', async () => {
        const usuario = userEvent.setup();
        dibujar();

        await usuario.click(await screen.findByRole('button', { name: 'Cancelar' }));

        const motivos = within(screen.getByRole('combobox', { name: 'Motivo' }))
            .getAllByRole('option')
            .map((opcion) => opcion.textContent);
        expect(motivos).toEqual(['Elige el motivo', 'El paciente desistió', 'Otro motivo']);
    });

    it('cancela con el motivo elegido', async () => {
        vi.mocked(appointmentsApi.cancelar).mockResolvedValue();
        const usuario = userEvent.setup();
        dibujar();

        await usuario.click(await screen.findByRole('button', { name: 'Cancelar' }));
        await usuario.selectOptions(screen.getByRole('combobox', { name: 'Motivo' }), 'Otro motivo');
        await usuario.click(screen.getByRole('button', { name: 'Sí, cancelar' }));

        expect(appointmentsApi.cancelar).toHaveBeenCalledWith(10, 'OTROS');
        expect(await screen.findByText('No tiene consultas programadas.')).toBeInTheDocument();
        // A la 1:00, con «la» (conArticulo). La hora termina en «p. m.», con espacios que cambian según la versión
        // de Intl: se compara hasta los minutos.
        expect(screen.getByRole('status')).toHaveTextContent(
            /^Se canceló la consulta del 15 de diciembre de 2026 a la 1:00/
        );
    });
});
