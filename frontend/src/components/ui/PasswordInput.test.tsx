import { createRef, type FormEvent } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import PasswordInput from '@/components/ui/PasswordInput';

describe('PasswordInput', () => {
    it('la contraseña empieza oculta, y el ojo la muestra y la vuelve a ocultar', async () => {
        const usuario = userEvent.setup();
        render(<PasswordInput placeholder="Contraseña" />);
        const campo = screen.getByPlaceholderText('Contraseña');
        const ojo = screen.getByRole('button', { name: 'Mostrar contraseña' });

        await usuario.type(campo, 'Clave-de-prueba-1');
        expect(campo).toHaveAttribute('type', 'password');
        expect(ojo).toHaveAttribute('aria-pressed', 'false');

        await usuario.click(ojo);
        expect(campo).toHaveAttribute('type', 'text');
        expect(campo).toHaveValue('Clave-de-prueba-1');
        expect(ojo).toHaveAttribute('aria-pressed', 'true');

        await usuario.click(ojo);
        expect(campo).toHaveAttribute('type', 'password');
        expect(ojo).toHaveAttribute('aria-pressed', 'false');
    });

    it('el ojo no envía el formulario', async () => {
        const enviar = vi.fn((evento: FormEvent<HTMLFormElement>) => evento.preventDefault());
        const usuario = userEvent.setup();
        render(
            <form onSubmit={enviar}>
                <PasswordInput placeholder="Contraseña" />
            </form>
        );

        await usuario.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));

        expect(enviar).not.toHaveBeenCalled();
    });

    it('entrega el campo a quien lo pide con ref, como el register de react-hook-form, y muestra el error', () => {
        const ref = createRef<HTMLInputElement>();
        render(<PasswordInput ref={ref} placeholder="Contraseña" error="Escribe tu contraseña" />);

        expect(ref.current).toBe(screen.getByPlaceholderText('Contraseña'));
        expect(screen.getByText('Escribe tu contraseña')).toBeInTheDocument();
    });
});
