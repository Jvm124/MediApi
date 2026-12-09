import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/pages/DashboardPage';
import { appointmentsApi } from '@/api/appointmentsApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/appointmentsApi', () => ({ appointmentsApi: { getMyAppointments: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

describe('DashboardPage', () => {
    it('el paciente tiene el mismo panel que los demás roles: menú, «Cerrar sesión» y quién entró', async () => {
        vi.mocked(appointmentsApi.getMyAppointments).mockResolvedValue([]);
        vi.mocked(useAuth).mockReturnValue(sesion(cuenta('PACIENTE', 'Luis Paredes', 'luis@ejemplo.com')));
        render(
            <MemoryRouter>
                <DashboardPage />
            </MemoryRouter>
        );

        expect(await screen.findByText('No tienes citas programadas todavía.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Mis citas' })).toHaveAttribute('href', '/paciente');
        expect(screen.getByRole('link', { name: 'Reservar cita' })).toHaveAttribute('href', '/reservar');
        expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
        expect(screen.getByText('LP')).toBeInTheDocument();
    });
});
