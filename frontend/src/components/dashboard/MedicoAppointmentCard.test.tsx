import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MedicoAppointmentCard from '@/components/dashboard/MedicoAppointmentCard';
import { appointmentsApi } from '@/api/appointmentsApi';
import type { MedicoAppointment } from '@/types/appointment.types';

// El backend es simulado (vi.mock).
vi.mock('@/api/appointmentsApi', () => ({ appointmentsApi: { atender: vi.fn(), marcarNoAsistio: vi.fn() } }));

const CONSULTA: MedicoAppointment = {
    id: 10,
    idPaciente: 2,
    pacienteNombre: 'Luis Pérez',
    pacienteEdad: 36,
    idMedico: 1,
    fecha: '2026-12-14T10:00:00',
    estado: 'PROGRAMADA',
};

// La hora del navegador ese día, como Date.now(). Las pruebas corren con la hora de Lima (vite.config.ts).
const a = (hora: string) => new Date(`2026-12-14T${hora}:00`).getTime();

interface Opciones {
    pacienteEdad?: number | null;
    fecha?: string;
    ahora?: number;
}

const dibujar = ({ pacienteEdad = 36, fecha = CONSULTA.fecha, ahora = a('09:00') }: Opciones = {}) => {
    const onCerrada = vi.fn();
    render(
        <MedicoAppointmentCard appointment={{ ...CONSULTA, pacienteEdad, fecha }} ahora={ahora} onCerrada={onCerrada} />
    );
    return onCerrada;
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

describe('MedicoAppointmentCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // En su agenda, el médico ve la edad de cada paciente, no su fecha de nacimiento (docs/adr/0019).
    it.each([
        [36, 'Luis Pérez, 36 años'],
        [1, 'Luis Pérez, 1 año'],
        [0, 'Luis Pérez, menos de 1 año'],
        // Si se registró antes de que se pidiera la fecha y todavía no la completó, no se sabe su edad.
        [null, 'Luis Pérez'],
    ])('con la edad %s, dice «%s»', (edad, texto) => {
        dibujar({ pacienteEdad: edad });

        expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(texto);
    });

    // «Marcar atendida» desde la hora de la consulta, y «No asistió» desde 30 minutos después (docs/adr/0020).
    describe('al cerrar la consulta', () => {
        it('antes de la hora, solo está «Marcar atendida», y desactivado', () => {
            dibujar({ ahora: a('09:59') });

            expect(screen.getByRole('button', { name: 'Marcar atendida' })).toBeDisabled();
            expect(screen.getByText('Desde la hora de la consulta')).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'No asistió' })).not.toBeInTheDocument();
        });

        it('desde la hora se puede atender, y «No asistió» dice desde cuándo se puede marcar', () => {
            dibujar({ ahora: a('10:29') });

            expect(screen.getByRole('button', { name: 'Marcar atendida' })).toBeEnabled();
            expect(screen.getByRole('button', { name: 'No asistió' })).toBeDisabled();
            // La hora termina en «a. m.», con espacios que cambian según la versión de Intl: se compara hasta los
            // minutos.
            expect(screen.getByText(/^«No asistió», desde las 10:30/)).toBeInTheDocument();
        });

        it('a la 1 de la tarde dice «desde la 1:30», no «las 1:30»', () => {
            dibujar({ fecha: '2026-12-14T13:00:00', ahora: a('13:10') });

            expect(screen.getByText(/^«No asistió», desde la 1:30/)).toBeInTheDocument();
        });

        it('desde los 30 minutos, «No asistió» primero pregunta, y «No» no cambia nada', async () => {
            const usuario = userEvent.setup();
            const onCerrada = dibujar({ ahora: a('10:30') });

            await usuario.click(screen.getByRole('button', { name: 'No asistió' }));

            expect(screen.getByText('¿Luis Pérez no vino a su consulta?')).toBeInTheDocument();
            expect(screen.getByText('Después ya no se podrá marcar como atendida.')).toBeInTheDocument();
            // El foco empieza en la respuesta que no cambia nada.
            expect(screen.getByRole('button', { name: 'No' })).toHaveFocus();

            await usuario.click(screen.getByRole('button', { name: 'No' }));

            expect(screen.queryByText('¿Luis Pérez no vino a su consulta?')).not.toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'No asistió' })).toHaveFocus();
            expect(appointmentsApi.marcarNoAsistio).not.toHaveBeenCalled();
            expect(onCerrada).not.toHaveBeenCalled();
        });

        it('«Sí, no asistió» lo guarda y avisa a la página', async () => {
            vi.mocked(appointmentsApi.marcarNoAsistio).mockResolvedValue();
            const usuario = userEvent.setup();
            const onCerrada = dibujar({ ahora: a('10:30') });

            await usuario.click(screen.getByRole('button', { name: 'No asistió' }));
            await usuario.click(screen.getByRole('button', { name: 'Sí, no asistió' }));

            expect(appointmentsApi.marcarNoAsistio).toHaveBeenCalledWith(10);
            expect(appointmentsApi.atender).not.toHaveBeenCalled();
            expect(onCerrada).toHaveBeenCalledWith(expect.objectContaining({ id: 10 }), 'NO_ASISTIO');
        });

        it('si el backend no lo acepta, su mensaje sale junto a la pregunta y se puede volver a intentar', async () => {
            const mensaje = '«No asistió» se puede marcar desde 30 minutos después de la hora de la consulta';
            vi.mocked(appointmentsApi.marcarNoAsistio).mockRejectedValue(rechazo(mensaje));
            const usuario = userEvent.setup();
            const onCerrada = dibujar({ ahora: a('10:30') });

            await usuario.click(screen.getByRole('button', { name: 'No asistió' }));
            await usuario.click(screen.getByRole('button', { name: 'Sí, no asistió' }));

            expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
            expect(screen.getByRole('button', { name: 'Sí, no asistió' })).toBeEnabled();
            expect(onCerrada).not.toHaveBeenCalled();
        });

        it('«Marcar atendida» lo guarda sin preguntar y avisa a la página', async () => {
            vi.mocked(appointmentsApi.atender).mockResolvedValue();
            const usuario = userEvent.setup();
            const onCerrada = dibujar({ ahora: a('10:05') });

            await usuario.click(screen.getByRole('button', { name: 'Marcar atendida' }));

            expect(appointmentsApi.atender).toHaveBeenCalledWith(10);
            expect(onCerrada).toHaveBeenCalledWith(expect.objectContaining({ id: 10 }), 'ATENDIDA');
        });

        it('si «Marcar atendida» falla, el mensaje sale en la tarjeta', async () => {
            vi.mocked(appointmentsApi.atender).mockRejectedValue(new Error('sin conexión'));
            const usuario = userEvent.setup();
            const onCerrada = dibujar({ ahora: a('10:05') });

            await usuario.click(screen.getByRole('button', { name: 'Marcar atendida' }));

            expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo marcar como atendida');
            expect(screen.getByRole('button', { name: 'Marcar atendida' })).toBeEnabled();
            expect(onCerrada).not.toHaveBeenCalled();
        });
    });
});
