import { afterEach, describe, expect, it, vi } from 'vitest';
import { comoDia, diaParaLeer, esDiaValido, hoy } from '@/utils/dias';

describe('dias', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('escribe un día como AAAA-MM-DD, con dos cifras en el mes y en el día', () => {
        expect(comoDia(new Date(2026, 0, 5))).toBe('2026-01-05');
    });

    it('hoy es la fecha del navegador: a las 11 de la noche todavía es hoy', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 11, 10, 23, 0));

        expect(hoy()).toBe('2026-12-10');
    });

    it.each([
        ['1990-03-12', true],
        ['2024-02-29', true],
        // 2026 no es bisiesto, y ningún mes tiene 30 de febrero.
        ['2026-02-29', false],
        ['1990-02-30', false],
        // El calendario deja escribir años de más de 4 cifras.
        ['121231-03-12', false],
        ['1990-3-12', false],
        ['', false],
    ])('esDiaValido(«%s») es %s', (dia, valido) => {
        expect(esDiaValido(dia)).toBe(valido);
    });

    it('escribe la fecha para leer, el mismo día que dice, sin correrse uno', () => {
        expect(diaParaLeer('1990-03-12')).toBe('12 de marzo de 1990');
        expect(diaParaLeer('1900-01-01')).toBe('1 de enero de 1900');
    });
});
