import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LandingPage from '@/pages/LandingPage';
import { useAuth } from '@/hooks/useAuth';
import { sesion } from '@/test/sesion';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

const dibujar = (ruta: string) =>
    render(
        <MemoryRouter initialEntries={[ruta]}>
            <LandingPage />
        </MemoryRouter>
    );

describe('LandingPage', () => {
    // jsdom no dibuja la página, así que no trae scrollIntoView: se pone un espía en su lugar.
    const original = Element.prototype.scrollIntoView;
    const bajar = vi.fn();

    beforeEach(() => {
        vi.mocked(useAuth).mockReturnValue(sesion(null));
        bajar.mockClear();
        Element.prototype.scrollIntoView = bajar;
    });

    afterEach(() => {
        Element.prototype.scrollIntoView = original;
    });

    it('al llegar con /#about, baja hasta «Sobre nosotros»', () => {
        dibujar('/#about');

        expect(bajar).toHaveBeenCalledOnce();
        // mock.contexts guarda el this de cada llamada: el elemento al que se le pidió bajar.
        expect(bajar.mock.contexts[0]).toBe(document.getElementById('about'));
    });

    it('sin sección en la dirección, se queda arriba', () => {
        dibujar('/');

        expect(bajar).not.toHaveBeenCalled();
    });
});
