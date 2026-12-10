import { AxiosError, AxiosHeaders } from 'axios';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AppointmentCard from '@/components/dashboard/AppointmentCard';
import { appointmentsApi } from '@/api/appointmentsApi';
import type { Appointment } from '@/types/appointment.types';

// El backend es simulado: cada prueba programa lo que responde al cancelar.
vi.mock('@/api/appointmentsApi', () => ({ appointmentsApi: { cancelar: vi.fn() } }));

const CITA: Appointment = {
    id: 10,
    idMedico: 3,
    medicoNombre: 'Dra. Ana Torres',
    especialidad: 'CARDIOLOGIA',
    idPaciente: 7,
    fecha: '2026-12-15T10:00:00',
    estado: 'PROGRAMADA',
};
// La hora de la cita, leída como la lee la tarjeta, y una hora, en milisegundos.
const HORA_DE_LA_CITA = new Date(CITA.fecha).getTime();
const UNA_HORA = 60 * 60 * 1000;

// Dibuja la tarjeta como si el reloj del navegador marcara esa hora.
const dibujar = (ahora: number) => {
    const onCancelada = vi.fn();
    render(<AppointmentCard appointment={CITA} ahora={ahora} onCancelada={onCancelada} />);
    return { onCancelada };
};

describe('AppointmentCard', () => {
    beforeEach(() => {
        vi.mocked(appointmentsApi.cancelar).mockReset();
    });

    it('muestra la especialidad con su nombre, no como la manda el backend', () => {
        dibujar(HORA_DE_LA_CITA - 48 * UNA_HORA);

        expect(screen.getByText(/^Cardiología · /)).toBeInTheDocument();
        expect(screen.queryByText(/CARDIOLOGIA/)).not.toBeInTheDocument();
    });

    it('a 24 horas justas de la cita todavía se puede cancelar', () => {
        dibujar(HORA_DE_LA_CITA - 24 * UNA_HORA);

        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled();
        expect(screen.queryByText('Hasta 24 horas antes')).not.toBeInTheDocument();
    });

    it('con menos de 24 horas, «Cancelar» está desactivado y dice hasta cuándo se podía', () => {
        dibujar(HORA_DE_LA_CITA - 24 * UNA_HORA + 1);

        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
        expect(screen.getByText('Hasta 24 horas antes')).toBeInTheDocument();
    });

    it('pregunta antes de cancelar, y con «No» la deja como estaba', async () => {
        const usuario = userEvent.setup();
        dibujar(HORA_DE_LA_CITA - 48 * UNA_HORA);

        await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));
        expect(screen.getByText('¿Cancelar esta cita?')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'No' })).toHaveFocus();

        await usuario.click(screen.getByRole('button', { name: 'No' }));
        expect(screen.queryByText('¿Cancelar esta cita?')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
        expect(appointmentsApi.cancelar).not.toHaveBeenCalled();
    });

    it('con «Sí, cancelar» la cancela sin elegir el motivo y avisa a la página', async () => {
        vi.mocked(appointmentsApi.cancelar).mockResolvedValue();
        const usuario = userEvent.setup();
        const { onCancelada } = dibujar(HORA_DE_LA_CITA - 48 * UNA_HORA);

        await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));
        await usuario.click(screen.getByRole('button', { name: 'Sí, cancelar' }));

        // Solo el id: sin motivo, el backend pone «El paciente desistió».
        expect(appointmentsApi.cancelar).toHaveBeenCalledWith(10);
        await waitFor(() => expect(onCancelada).toHaveBeenCalledWith(CITA));
    });

    it('si el backend la rechaza, muestra su mensaje y se puede volver a intentar', async () => {
        vi.mocked(appointmentsApi.cancelar).mockRejectedValue(
            new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
                status: 400,
                statusText: '',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { detail: 'La consulta solo se puede cancelar con al menos 24 horas de anticipación.' },
            })
        );
        const usuario = userEvent.setup();
        const { onCancelada } = dibujar(HORA_DE_LA_CITA - 48 * UNA_HORA);

        await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));
        await usuario.click(screen.getByRole('button', { name: 'Sí, cancelar' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('al menos 24 horas de anticipación');
        expect(screen.getByRole('button', { name: 'Sí, cancelar' })).toBeEnabled();
        expect(onCancelada).not.toHaveBeenCalled();
    });
});
