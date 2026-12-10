import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/pages/DashboardPage';
import { appointmentsApi } from '@/api/appointmentsApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { Appointment, EstadoAlReservar } from '@/types/appointment.types';
import type { Especialidad } from '@/types/medico.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/appointmentsApi', () => ({ appointmentsApi: { getMyAppointments: vi.fn(), cancelar: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
// El reloj del navegador, parado el 1 de diciembre de 2026 a las 9:00: faltan días para las citas de las pruebas.
vi.mock('@/hooks/useHoraActual', () => ({ useHoraActual: () => new Date('2026-12-01T09:00:00').getTime() }));

const cita = (
    id: number,
    medicoNombre: string,
    fecha: string,
    especialidad: Especialidad = 'CARDIOLOGIA'
): Appointment => ({
    id,
    idMedico: id,
    medicoNombre,
    especialidad,
    idPaciente: 7,
    fecha,
    estado: 'PROGRAMADA',
});

const dibujar = () =>
    render(
        <MemoryRouter>
            <DashboardPage />
        </MemoryRouter>
    );

// Muestra el estado de la navegación, para ver que la página lo borra.
const EstadoDeLaNavegacion = () => <span data-testid="estado">{JSON.stringify(useLocation().state)}</span>;

describe('DashboardPage', () => {
    it('el paciente tiene el mismo panel que los demás roles: menú, «Cerrar sesión» y quién entró', async () => {
        vi.mocked(appointmentsApi.getMyAppointments).mockResolvedValue([]);
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes', 'luis@ejemplo.com')));
        dibujar();

        expect(await screen.findByText('No tienes citas programadas todavía.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Mis citas' })).toHaveAttribute('href', '/paciente');
        expect(screen.getByRole('link', { name: 'Reservar cita' })).toHaveAttribute('href', '/reservar');
        expect(screen.getByRole('link', { name: 'Mi perfil' })).toHaveAttribute('href', '/paciente/perfil');
        expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
        expect(screen.getByText('LP')).toBeInTheDocument();
    });

    it('al cancelar una cita, sale de la lista y aparece el aviso', async () => {
        vi.mocked(appointmentsApi.getMyAppointments).mockResolvedValue([
            cita(10, 'Dra. Ana Torres', '2026-12-15T13:00:00'),
            cita(11, 'Dr. Juan Ríos', '2026-12-16T15:00:00'),
        ]);
        vi.mocked(appointmentsApi.cancelar).mockResolvedValue();
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes')));
        const usuario = userEvent.setup();
        dibujar();

        const lista = await screen.findByRole('list', { name: 'Citas programadas' });
        const [primera] = within(lista).getAllByRole('listitem');
        await usuario.click(within(primera).getByRole('button', { name: 'Cancelar' }));
        await usuario.click(within(primera).getByRole('button', { name: 'Sí, cancelar' }));

        // La hora termina en «a. m.», con espacios que cambian según la versión de Intl: se compara hasta los minutos.
        // A la 1:00, con «la» (conArticulo).
        expect(await screen.findByText(/^Se canceló tu cita del 15 de diciembre de 2026 a la 1:00/)).toBeVisible();
        expect(screen.getByRole('status')).toHaveTextContent('Se canceló tu cita');
        expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
        expect(within(lista).queryByText('Dra. Ana Torres')).not.toBeInTheDocument();
        expect(within(lista).getByText('Dr. Juan Ríos')).toBeInTheDocument();
    });

    // Hallazgo 15 de la prueba con Docker: al reservar se llegaba aquí sin ningún aviso.
    it('al llegar desde la reserva, dice qué cita se reservó, y una sola vez', async () => {
        const reservada = cita(30, 'Rosa Quispe', '2026-12-14T13:00:00', 'DERMATOLOGIA');
        vi.mocked(appointmentsApi.getMyAppointments).mockResolvedValue([reservada]);
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes')));
        const estado: EstadoAlReservar = { reservada };
        render(
            <MemoryRouter initialEntries={[{ pathname: '/paciente', state: estado }]}>
                <Routes>
                    <Route
                        path="/paciente"
                        element={
                            <>
                                <DashboardPage />
                                <EstadoDeLaNavegacion />
                            </>
                        }
                    />
                </Routes>
            </MemoryRouter>
        );

        // La caja del aviso está desde el comienzo, vacía, y el aviso llega con las citas: así el lector de pantalla
        // lo lee.
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
        expect(
            await screen.findByText(
                /^Reservaste tu cita con Rosa Quispe, de Dermatología, el 14 de diciembre de 2026 a la 1:00/
            )
        ).toBeVisible();
        expect(screen.getByRole('status')).toHaveTextContent('Reservaste tu cita');
        // La página borró el estado de la navegación: al recargar, no diría que se reservó otra vez.
        expect(screen.getByTestId('estado')).toHaveTextContent('null');
    });

    it('busca la especialidad como se ve: «dermatologia», sin tilde, encuentra la de Dermatología', async () => {
        vi.mocked(appointmentsApi.getMyAppointments).mockResolvedValue([
            cita(10, 'Dra. Ana Torres', '2026-12-15T10:00:00'),
            cita(11, 'Dr. Juan Ríos', '2026-12-16T15:00:00', 'DERMATOLOGIA'),
        ]);
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes')));
        const usuario = userEvent.setup();
        dibujar();

        const lista = await screen.findByRole('list', { name: 'Citas programadas' });
        await usuario.type(screen.getByRole('searchbox', { name: 'Buscar en tus citas' }), 'dermatologia');

        expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
        expect(within(lista).getByText('Dr. Juan Ríos')).toBeInTheDocument();
        expect(within(lista).getByText(/^Dermatología · /)).toBeInTheDocument();
    });
});
