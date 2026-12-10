import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { describe, expect, it, vi } from 'vitest';
import CamposDireccion from '@/components/ui/CamposDireccion';
import { direccionSchema } from '@/schemas/direccionSchema';

// Un formulario mínimo, armado como los de las páginas: el FormProvider le da a CamposDireccion register y los
// errores del formulario.
const esquema = z.object({ direccion: direccionSchema });
type Datos = z.infer<typeof esquema>;

const Formulario = ({ onEnviar }: { onEnviar: (datos: Datos) => void }) => {
    const formulario = useForm<Datos>({ resolver: zodResolver(esquema) });
    return (
        <form onSubmit={formulario.handleSubmit(onEnviar)} noValidate>
            <FormProvider {...formulario}>
                <CamposDireccion />
            </FormProvider>
            <button type="submit">Enviar</button>
        </form>
    );
};

const dibujar = () => {
    const onEnviar = vi.fn();
    render(<Formulario onEnviar={onEnviar} />);
    return { onEnviar, usuario: userEvent.setup() };
};

describe('CamposDireccion', () => {
    it('tiene los siete campos, con las etiquetas de Perú', () => {
        dibujar();

        for (const etiqueta of [
            'Calle / Av.',
            'Número (opcional)',
            'Complemento (opcional)',
            'Barrio / Distrito',
            'Ciudad',
            'Código postal',
            'Departamento',
        ]) {
            expect(screen.getByPlaceholderText(etiqueta)).toBeInTheDocument();
        }
        expect(screen.queryByPlaceholderText('Estado / Región')).not.toBeInTheDocument();
    });

    it('el código postal admite 5 cifras y en el celular pide el teclado de números', () => {
        dibujar();

        const codigoPostal = screen.getByPlaceholderText('Código postal');
        expect(codigoPostal).toHaveAttribute('maxlength', '5');
        expect(codigoPostal).toHaveAttribute('inputmode', 'numeric');
    });

    it('vacía no se envía, y avisa en cada campo obligatorio, no en el número ni en el complemento', async () => {
        const { onEnviar, usuario } = dibujar();

        await usuario.click(screen.getByRole('button', { name: 'Enviar' }));

        expect(await screen.findByText('La calle es obligatoria')).toBeInTheDocument();
        expect(screen.getByText('El barrio o distrito es obligatorio')).toBeInTheDocument();
        expect(screen.getByText('La ciudad es obligatoria')).toBeInTheDocument();
        expect(screen.getByText('Código postal de 5 dígitos')).toBeInTheDocument();
        expect(screen.getByText('El departamento es obligatorio')).toBeInTheDocument();
        // Cinco avisos: el número y el complemento son opcionales.
        expect(document.querySelectorAll('p.text-red-500')).toHaveLength(5);
        expect(onEnviar).not.toHaveBeenCalled();
    });

    it('con los campos obligatorios llenos, el formulario la envía', async () => {
        const { onEnviar, usuario } = dibujar();

        await usuario.type(screen.getByPlaceholderText('Calle / Av.'), 'Av. Arequipa');
        await usuario.type(screen.getByPlaceholderText('Barrio / Distrito'), 'Miraflores');
        await usuario.type(screen.getByPlaceholderText('Ciudad'), 'Lima');
        await usuario.type(screen.getByPlaceholderText('Código postal'), '15074');
        await usuario.type(screen.getByPlaceholderText('Departamento'), 'Lima');
        await usuario.click(screen.getByRole('button', { name: 'Enviar' }));

        await waitFor(() => expect(onEnviar).toHaveBeenCalledTimes(1));
        expect(onEnviar.mock.calls[0][0]).toEqual({
            direccion: {
                calle: 'Av. Arequipa',
                numero: '',
                complemento: '',
                barrio: 'Miraflores',
                ciudad: 'Lima',
                codigo_postal: '15074',
                estado: 'Lima',
            },
        });
    });
});
