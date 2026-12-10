import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Input from '@/components/ui/Input';

describe('Input', () => {
    it('con label, la etiqueta es el nombre del campo, y al tocarla se enfoca el campo', async () => {
        const usuario = userEvent.setup();
        render(<Input label="Ciudad" defaultValue="Lima" />);

        const campo = screen.getByLabelText('Ciudad');
        expect(campo).toHaveValue('Lima');
        await usuario.click(screen.getByText('Ciudad'));
        expect(campo).toHaveFocus();
    });

    // Cada Input tiene su propio id (useId): si se repitiera, las dos etiquetas apuntarían al mismo campo.
    it('dos campos con el mismo dato se distinguen por su etiqueta', () => {
        render(
            <>
                <Input label="Ciudad" defaultValue="Lima" />
                <Input label="Departamento" defaultValue="Lima" />
            </>
        );

        const ciudad = screen.getByLabelText('Ciudad');
        const departamento = screen.getByLabelText('Departamento');
        expect(ciudad).not.toBe(departamento);
        expect(ciudad.id).not.toBe(departamento.id);
    });

    it('el aviso de error va unido al campo, que queda marcado como inválido', () => {
        render(<Input label="Teléfono" error="Debe empezar con 9 y tener 9 dígitos" />);

        const campo = screen.getByLabelText('Teléfono');
        expect(campo).toHaveAccessibleDescription('Debe empezar con 9 y tener 9 dígitos');
        expect(campo).toHaveAttribute('aria-invalid', 'true');
    });

    it('sin error, el campo no está marcado como inválido ni tiene descripción', () => {
        render(<Input label="Teléfono" />);

        const campo = screen.getByLabelText('Teléfono');
        expect(campo).not.toHaveAttribute('aria-invalid');
        expect(campo).not.toHaveAttribute('aria-describedby');
    });

    it('si el campo trae su id, la etiqueta usa ese', () => {
        render(<Input id="correo-nuevo" label="Correo" />);

        expect(screen.getByLabelText('Correo')).toHaveAttribute('id', 'correo-nuevo');
    });
});
