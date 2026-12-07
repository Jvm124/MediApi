import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { getErrorMessage } from '@/utils/getErrorMessage';

// Un error de axios como los que llegan cuando el backend responde con ese código y ese cuerpo.
const errorDelBackend = (status: number, data: unknown) =>
    new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data,
    });

describe('getErrorMessage', () => {
    it('muestra el detail del ProblemDetail del backend', () => {
        const err = errorDelBackend(400, {
            status: 400,
            title: 'Bad Request',
            detail: 'Ya existe un paciente con ese email',
        });

        expect(getErrorMessage(err, 'No se pudo registrar al paciente')).toBe('Ya existe un paciente con ese email');
    });

    it('sin cuerpo, como en un 401, usa el mensaje por defecto', () => {
        expect(getErrorMessage(errorDelBackend(401, ''), 'No se pudo entrar')).toBe('No se pudo entrar');
    });

    it('con un detail en blanco, usa el mensaje por defecto', () => {
        expect(getErrorMessage(errorDelBackend(500, { detail: '   ' }), 'Algo falló')).toBe('Algo falló');
    });

    it('con un error que no viene de axios, usa el mensaje por defecto', () => {
        expect(getErrorMessage(new Error('Sin red'), 'Algo falló')).toBe('Algo falló');
    });
});
