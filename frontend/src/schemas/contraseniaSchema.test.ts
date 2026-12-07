import { describe, expect, it } from 'vitest';
import { contraseniaSegura, MENSAJE_DEMASIADO_LARGA } from '@/schemas/contraseniaSchema';

// Los mensajes de error de una contraseña, o una lista vacía si es válida.
const erroresDe = (contrasenia: string) =>
    contraseniaSegura.safeParse(contrasenia).error?.issues.map((issue) => issue.message) ?? [];

// La misma regla que @ContraseniaSegura en el backend, que prueba ContraseniaSeguraTest.
describe('contraseniaSegura', () => {
    it('acepta una contraseña con mayúscula, minúscula y número', () => {
        expect(erroresDe('Clave-de-prueba-1')).toEqual([]);
    });

    it.each([
        ['Ab1', 'Mínimo 8 caracteres'],
        ['clave-de-prueba-1', 'Debe contener al menos una mayúscula'],
        ['CLAVE-DE-PRUEBA-1', 'Debe contener al menos una minúscula'],
        ['Clave-de-prueba', 'Debe contener al menos un número'],
    ])('rechaza «%s»: %s', (contrasenia, mensaje) => {
        expect(erroresDe(contrasenia)).toContain(mensaje);
    });

    it('cuenta las letras con tilde y la ñ como mayúsculas o minúsculas', () => {
        expect(erroresDe('ÑANDÚ-pequeño-1')).toEqual([]);
    });

    // BCrypt no admite más de 72 bytes, y una ñ ocupa 2.
    it('acepta 72 bytes y rechaza 73, aunque sean menos letras', () => {
        const base = 'Clave1' + 'a'.repeat(64); // 70 letras, 70 bytes

        expect(erroresDe(base + 'aa')).toEqual([]); // 72 bytes
        expect(erroresDe(base + 'ña')).toEqual([MENSAJE_DEMASIADO_LARGA]); // 72 letras, 73 bytes
    });
});
