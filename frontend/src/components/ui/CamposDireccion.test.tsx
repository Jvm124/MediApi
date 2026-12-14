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

// Cómo se abre el formulario: con etiquetas o no, y con datos o vacío.
interface Opciones {
    conEtiquetas?: boolean;
    valores?: Datos;
}

const Formulario = ({ onEnviar, conEtiquetas, valores }: Opciones & { onEnviar: (datos: Datos) => void }) => {
    const formulario = useForm<Datos>({ resolver: zodResolver(esquema), defaultValues: valores });
    return (
        <form onSubmit={formulario.handleSubmit(onEnviar)} noValidate>
            <FormProvider {...formulario}>
                <CamposDireccion conEtiquetas={conEtiquetas} />
            </FormProvider>
            <button type="submit">Enviar</button>
        </form>
    );
};

const dibujar = (opciones: Opciones = {}) => {
    const onEnviar = vi.fn();
    render(<Formulario onEnviar={onEnviar} {...opciones} />);
    return { onEnviar, usuario: userEvent.setup() };
};

// El nombre de cada campo, en orden.
const NOMBRES = [
    'Calle / Av.',
    'Número (opcional)',
    'Complemento (opcional)',
    'Barrio / Distrito',
    'Ciudad',
    'Código postal',
    'Departamento',
];

describe('CamposDireccion', () => {
    it('tiene los siete campos, con las etiquetas de Perú', () => {
        dibujar();

        for (const nombre of NOMBRES) {
            expect(screen.getByPlaceholderText(nombre)).toBeInTheDocument();
        }
        expect(screen.queryByPlaceholderText('Estado / Región')).not.toBeInTheDocument();
        // En un formulario que se abre vacío, el placeholder basta: no hay etiquetas arriba.
        expect(document.querySelectorAll('label')).toHaveLength(0);
    });

    // Los perfiles se abren con los datos cargados, y entonces no se ve ningún placeholder: sin las etiquetas, la
    // ciudad y el departamento serían dos «Lima» sin nombre.
    it('con etiquetas, cada campo lleva su nombre arriba, unido al campo', () => {
        dibujar({
            conEtiquetas: true,
            valores: {
                direccion: {
                    calle: 'Av. Arequipa',
                    numero: '1200',
                    complemento: '',
                    barrio: 'Miraflores',
                    ciudad: 'Lima',
                    codigo_postal: '15074',
                    estado: 'Lima',
                },
            },
        });

        expect(screen.getByLabelText('Ciudad')).toHaveValue('Lima');
        expect(screen.getByLabelText('Departamento')).toHaveValue('Lima');
        for (const nombre of NOMBRES) {
            // El nombre está una sola vez: arriba, y no repetido adentro como placeholder.
            expect(screen.getByLabelText(nombre)).not.toHaveAttribute('placeholder');
        }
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
