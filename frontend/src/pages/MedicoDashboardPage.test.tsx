import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MedicoDashboardPage from '@/pages/MedicoDashboardPage';
import { appointmentsApi } from '@/api/appointmentsApi';
import { useAuth } from '@/hooks/useAuth';
import { useHoraActual } from '@/hooks/useHoraActual';
import { cuenta, sesion } from '@/test/sesion';
import type { MedicoAppointment } from '@/types/appointment.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/appointmentsApi', () => ({
    appointmentsApi: {
        getMedicoAppointments: vi.fn(),
        atender: vi.fn(),
        marcarNoAsistio: vi.fn(),
        pedirCancelacion: vi.fn(),
    },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
// El reloj del navegador, parado: cada prueba elige la hora (dibujar).
vi.mock('@/hooks/useHoraActual', () => ({ useHoraActual: vi.fn() }));

const consulta = (id: number, pacienteNombre: string, fecha: string): MedicoAppointment => ({
    id,
    idPaciente: id,
    pacienteNombre,
    pacienteEdad: null,
    idMedico: 1,
    fecha,
    estado: 'PROGRAMADA',
    cancelacion: null,
});

const ANTERIOR = consulta(1, 'Ana Núñez', '2026-12-09T16:00:00');
// A las 11:00 ya pasaron más de 30 minutos desde las 9:00: se puede marcar «No asistió».
const HOY_TEMPRANO = consulta(2, 'Luis Paredes', '2026-12-10T09:00:00');
const HOY_TARDE = consulta(3, 'Sofía Ramos', '2026-12-10T15:00:00');
const MANANA = consulta(4, 'Carlos Díaz', '2026-12-11T10:00:00');

// Por omisión, el jueves 10 de diciembre de 2026 a las 11:00, con la hora de Lima (vite.config.ts).
const dibujar = (consultas: MedicoAppointment[], ahora = '2026-12-10T11:00:00') => {
    vi.mocked(useHoraActual).mockReturnValue(new Date(ahora).getTime());
    vi.mocked(appointmentsApi.getMedicoAppointments).mockResolvedValue(consultas);
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('MEDICO', 'Elena Castro')));
    render(
        <MemoryRouter>
            <MedicoDashboardPage />
        </MemoryRouter>
    );
};

// Los pacientes de una parte de la agenda, en el orden en que salen.
const pacientesDe = (parte: string) =>
    within(screen.getByRole('list', { name: parte }))
        .getAllByRole('heading', { level: 3 })
        .map((titulo) => titulo.textContent);

describe('MedicoDashboardPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('separa la agenda en días anteriores, hoy y próximos días (docs/adr/0020)', async () => {
        dibujar([ANTERIOR, HOY_TEMPRANO, HOY_TARDE, MANANA]);

        expect(await screen.findByRole('list', { name: 'Hoy' })).toBeInTheDocument();
        expect(pacientesDe('Días anteriores')).toEqual(['Ana Núñez']);
        expect(pacientesDe('Hoy')).toEqual(['Luis Paredes', 'Sofía Ramos']);
        expect(pacientesDe('Próximos días')).toEqual(['Carlos Díaz']);
        expect(screen.getByText('Siguen como programadas: márcalas como atendidas o como «No asistió».'))
            .toBeInTheDocument();
    });

    it('a las 8 de la noche, hoy sigue siendo el 10 en Lima, aunque en UTC ya sea el 11', async () => {
        dibujar([HOY_TARDE, MANANA], '2026-12-10T20:00:00');

        expect(await screen.findByRole('list', { name: 'Hoy' })).toBeInTheDocument();
        expect(pacientesDe('Hoy')).toEqual(['Sofía Ramos']);
        expect(pacientesDe('Próximos días')).toEqual(['Carlos Díaz']);
        expect(screen.queryByRole('heading', { name: 'Días anteriores' })).not.toBeInTheDocument();
    });

    it('sin días anteriores por marcar, esa parte no sale, y las partes vacías lo dicen', async () => {
        dibujar([MANANA]);

        expect(await screen.findByText('No tienes consultas hoy.')).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Días anteriores' })).not.toBeInTheDocument();
        expect(pacientesDe('Próximos días')).toEqual(['Carlos Díaz']);
    });

    it('sin ninguna consulta, lo dice una sola vez', async () => {
        dibujar([]);

        expect(await screen.findByText('No tienes consultas programadas.')).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Hoy' })).not.toBeInTheDocument();
    });

    it('al marcar «No asistió», la consulta sale de la agenda y aparece el aviso', async () => {
        vi.mocked(appointmentsApi.marcarNoAsistio).mockResolvedValue();
        const usuario = userEvent.setup();
        dibujar([HOY_TEMPRANO, HOY_TARDE]);

        await usuario.click(await screen.findByRole('button', { name: 'No asistió' }));
        await usuario.click(screen.getByRole('button', { name: 'Sí, no asistió' }));

        expect(appointmentsApi.marcarNoAsistio).toHaveBeenCalledWith(2);
        expect(await screen.findByRole('status')).toHaveTextContent('Se marcó que Luis Paredes no asistió');
        expect(pacientesDe('Hoy')).toEqual(['Sofía Ramos']);
    });

    it('al marcar una consulta como atendida, sale de la agenda y aparece el aviso', async () => {
        vi.mocked(appointmentsApi.atender).mockResolvedValue();
        const usuario = userEvent.setup();
        dibujar([ANTERIOR, HOY_TARDE]);

        const anteriores = await screen.findByRole('list', { name: 'Días anteriores' });
        await usuario.click(within(anteriores).getByRole('button', { name: 'Marcar atendida' }));

        expect(appointmentsApi.atender).toHaveBeenCalledWith(1);
        expect(await screen.findByRole('status')).toHaveTextContent('Se marcó como atendida la consulta de Ana Núñez');
        // Ya no queda ninguna de días anteriores: esa parte desaparece.
        expect(screen.queryByRole('heading', { name: 'Días anteriores' })).not.toBeInTheDocument();
        expect(pacientesDe('Hoy')).toEqual(['Sofía Ramos']);
    });

    // La consulta no se cancela al pedirlo: la cancela un administrador, si lo aprueba (docs/adr/0021).
    it('al pedir la cancelación, la consulta sigue en la agenda, con «Cancelación pedida»', async () => {
        const motivo = 'Tengo una cirugía de emergencia';
        vi.mocked(appointmentsApi.pedirCancelacion).mockResolvedValue({ estado: 'PENDIENTE', motivo, respuesta: null });
        const usuario = userEvent.setup();
        dibujar([MANANA]);

        const proximas = await screen.findByRole('list', { name: 'Próximos días' });
        await usuario.click(within(proximas).getByRole('button', { name: 'Pedir cancelación' }));
        await usuario.type(within(proximas).getByRole('textbox'), motivo);
        await usuario.click(within(proximas).getByRole('button', { name: 'Pedir cancelación' }));

        expect(appointmentsApi.pedirCancelacion).toHaveBeenCalledWith(4, motivo);
        expect(await screen.findByRole('status')).toHaveTextContent(
            'Se pidió la cancelación de la consulta de Carlos Díaz'
        );
        expect(pacientesDe('Próximos días')).toEqual(['Carlos Díaz']);
        expect(within(proximas).getByText('Cancelación pedida')).toBeInTheDocument();
        expect(within(proximas).queryByRole('button', { name: 'Pedir cancelación' })).not.toBeInTheDocument();
    });
});
