import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RecepcionReservarPage from '@/pages/RecepcionReservarPage';
import { appointmentsApi } from '@/api/appointmentsApi';
import { medicosApi } from '@/api/medicosApi';
import { pacientesApi } from '@/api/pacientesApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { PacienteDetalle } from '@/types/paciente.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/appointmentsApi', () => ({ appointmentsApi: { create: vi.fn() } }));
vi.mock('@/api/medicosApi', () => ({ medicosApi: { listarDisponibles: vi.fn() } }));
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
    render(
        <MemoryRouter initialEntries={['/recepcion/reservar/7']}>
            <Routes>
                <Route path="/recepcion/reservar/:idPaciente" element={<RecepcionReservarPage />} />
            </Routes>
        </MemoryRouter>
    );
};

describe('RecepcionReservarPage', () => {
    // Hoy es el 10 de diciembre de 2026 a las 9:00: el 14 está dentro de la agenda.
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
        vi.mocked(pacientesApi.detallar).mockResolvedValue(PACIENTE);
        vi.mocked(medicosApi.listarDisponibles).mockResolvedValue([
            { id: 3, nombre: 'Martín Aguirre', especialidad: 'CARDIOLOGIA' },
            { id: 5, nombre: 'Rosa Quispe', especialidad: 'DERMATOLOGIA' },
        ]);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('al reservar, avisa con quién, qué día y a qué hora, y deja el formulario listo para otra', async () => {
        vi.mocked(appointmentsApi.create).mockResolvedValue({
            id: 31,
            idMedico: 5,
            medicoNombre: 'Rosa Quispe',
            especialidad: 'DERMATOLOGIA',
            idPaciente: 7,
            fecha: '2026-12-14T13:00:00',
            estado: 'PROGRAMADA',
        });
        const usuario = userEvent.setup();
        dibujar();

        await usuario.selectOptions(await screen.findByLabelText('Médico'), 'Rosa Quispe · Dermatología');
        await usuario.type(screen.getByLabelText('Día'), '2026-12-14');
        await usuario.selectOptions(screen.getByLabelText('Hora'), '13:00');
        await usuario.click(screen.getByRole('button', { name: 'Reservar' }));

        expect(appointmentsApi.create).toHaveBeenCalledWith({ idMedico: 5, idPaciente: 7, fecha: '2026-12-14T13:00' });
        // La hora termina en «p. m.», con espacios que cambian según la versión de Intl: se compara hasta los minutos.
        expect(
            await screen.findByText(
                /^Consulta reservada con Rosa Quispe, de Dermatología, el 14 de diciembre de 2026 a la 1:00/
            )
        ).toBeVisible();
        expect(screen.getByRole('status')).toHaveTextContent('Consulta reservada');
        expect(screen.getByLabelText('Hora')).toHaveValue('');
    });
});
