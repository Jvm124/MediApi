import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReservarCitaPage from '@/pages/ReservarCitaPage';
import DashboardPage from '@/pages/DashboardPage';
import { appointmentsApi } from '@/api/appointmentsApi';
import { medicosApi } from '@/api/medicosApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { Appointment } from '@/types/appointment.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/appointmentsApi', () => ({
    appointmentsApi: { create: vi.fn(), getMyAppointments: vi.fn(), cancelar: vi.fn() },
}));
vi.mock('@/api/medicosApi', () => ({ medicosApi: { listarDisponibles: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

// La cita como la devuelve el backend al reservarla: a la 1:00 p. m., para ver el artículo «la».
const RESERVADA: Appointment = {
    id: 30,
    idMedico: 5,
    medicoNombre: 'Rosa Quispe',
    especialidad: 'DERMATOLOGIA',
    idPaciente: 2,
    fecha: '2026-12-14T13:00:00',
    estado: 'PROGRAMADA',
};

// Un 400 del backend, con su mensaje en detail, como lo manda TratadorDeErrores.
const rechazo = (detail: string) =>
    new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail },
    });

// La reserva y «Mis citas», con sus rutas: al reservar, se pasa de una a la otra, como en la app.
const dibujar = () => {
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes')));
    render(
        <MemoryRouter initialEntries={['/reservar']}>
            <Routes>
                <Route path="/reservar" element={<ReservarCitaPage />} />
                <Route path="/paciente" element={<DashboardPage />} />
            </Routes>
        </MemoryRouter>
    );
};

// Elige a Rosa Quispe, el lunes 14 de diciembre a la 1:00 p. m., y reserva.
const reservar = async (usuario: ReturnType<typeof userEvent.setup>) => {
    await usuario.click(await screen.findByRole('radio', { name: /Rosa Quispe/ }));
    await usuario.type(screen.getByLabelText('Día'), '2026-12-14');
    await usuario.selectOptions(screen.getByLabelText('Hora'), '13:00');
    await usuario.click(screen.getByRole('button', { name: 'Reservar' }));
};

describe('ReservarCitaPage', () => {
    // Hoy es el 10 de diciembre de 2026 a las 9:00: el 14 está dentro de la agenda.
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
        vi.mocked(medicosApi.listarDisponibles).mockResolvedValue([
            { id: 3, nombre: 'Martín Aguirre', especialidad: 'CARDIOLOGIA' },
            { id: 5, nombre: 'Rosa Quispe', especialidad: 'DERMATOLOGIA' },
        ]);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // Hallazgo 15 de la prueba con Docker: al reservar se llegaba a «Mis citas» sin ningún aviso.
    it('al reservar, «Mis citas» dice qué cita se reservó', async () => {
        vi.mocked(appointmentsApi.create).mockResolvedValue(RESERVADA);
        vi.mocked(appointmentsApi.getMyAppointments).mockResolvedValue([RESERVADA]);
        const usuario = userEvent.setup();
        dibujar();

        await reservar(usuario);

        expect(appointmentsApi.create).toHaveBeenCalledWith({ idMedico: 5, fecha: '2026-12-14T13:00' });
        // La hora termina en «p. m.», con espacios que cambian según la versión de Intl: se compara hasta los minutos.
        expect(
            await screen.findByText(
                /^Reservaste tu cita con Rosa Quispe, de Dermatología, el 14 de diciembre de 2026 a la 1:00/
            )
        ).toBeVisible();
        expect(screen.getByRole('status')).toHaveTextContent('Reservaste tu cita');
    });

    it('si el backend no acepta la reserva, se queda en la página y dice por qué', async () => {
        vi.mocked(appointmentsApi.create).mockRejectedValue(rechazo('El médico ya tiene otra consulta a esa hora'));
        const usuario = userEvent.setup();
        dibujar();

        await reservar(usuario);

        expect(await screen.findByRole('alert')).toHaveTextContent('El médico ya tiene otra consulta a esa hora');
        expect(screen.getByRole('button', { name: 'Reservar' })).toBeInTheDocument();
        expect(appointmentsApi.getMyAppointments).not.toHaveBeenCalled();
    });
});
