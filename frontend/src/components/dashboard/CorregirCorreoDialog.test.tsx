import { AxiosError, AxiosHeaders } from 'axios';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CorregirCorreoDialog from '@/components/dashboard/CorregirCorreoDialog';
import { pacientesApi } from '@/api/pacientesApi';
import type { PacienteDetalle } from '@/types/paciente.types';

// El backend es simulado: vi.mock cambia el módulo pacientesApi por uno con funciones vacías, que cada prueba
// programa con mockResolvedValue (responde bien) o mockRejectedValue (responde con un error).
vi.mock('@/api/pacientesApi', () => ({ pacientesApi: { corregirCorreo: vi.fn() } }));

const PACIENTE = { id: 7, nombre: 'Luis Pérez', email: 'luis@ejemplo.com' };
const CORREGIDO: PacienteDetalle = {
    ...PACIENTE,
    email: 'luis.perez@ejemplo.com',
    telefono: '987654321',
    documento: '20000001',
    fechaNacimiento: '1990-03-12',
    direccion: { calle: 'Av. Arequipa', barrio: 'Miraflores', ciudad: 'Lima', codigo_postal: '15074', estado: 'Lima' },
};

const dibujar = () => {
    const onCorregido = vi.fn();
    const onCerrar = vi.fn();
    render(<CorregirCorreoDialog paciente={PACIENTE} onCorregido={onCorregido} onCerrar={onCerrar} />);
    return { onCorregido, onCerrar, campo: screen.getByPlaceholderText('Correo') };
};

describe('CorregirCorreoDialog', () => {
    beforeEach(() => {
        vi.mocked(pacientesApi.corregirCorreo).mockReset();
    });

    it('se abre con el correo que tiene la ficha', () => {
        const { campo } = dibujar();

        expect(screen.getByRole('dialog', { name: 'Correo de Luis Pérez' })).toBeVisible();
        expect(campo).toHaveValue('luis@ejemplo.com');
    });

    it('con un correo inválido no llama al backend', async () => {
        const usuario = userEvent.setup();
        const { campo } = dibujar();

        await usuario.clear(campo);
        await usuario.type(campo, 'sin-arroba');
        await usuario.click(screen.getByRole('button', { name: 'Guardar' }));

        expect(await screen.findByText('Correo inválido')).toBeInTheDocument();
        expect(pacientesApi.corregirCorreo).not.toHaveBeenCalled();
    });

    it('guarda el correo nuevo, avisa con la ficha corregida y se cierra', async () => {
        vi.mocked(pacientesApi.corregirCorreo).mockResolvedValue(CORREGIDO);
        const usuario = userEvent.setup();
        const { campo, onCorregido, onCerrar } = dibujar();

        await usuario.clear(campo);
        await usuario.type(campo, 'luis.perez@ejemplo.com');
        await usuario.click(screen.getByRole('button', { name: 'Guardar' }));

        await waitFor(() => expect(onCerrar).toHaveBeenCalled());
        expect(pacientesApi.corregirCorreo).toHaveBeenCalledWith(7, 'luis.perez@ejemplo.com');
        expect(onCorregido).toHaveBeenCalledWith(CORREGIDO);
    });

    it('si el backend lo rechaza, muestra su mensaje y la ventana sigue abierta', async () => {
        vi.mocked(pacientesApi.corregirCorreo).mockRejectedValue(
            new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
                status: 400,
                statusText: '',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { detail: 'Ya existe un paciente con ese email' },
            })
        );
        const usuario = userEvent.setup();
        const { campo, onCorregido, onCerrar } = dibujar();

        await usuario.clear(campo);
        await usuario.type(campo, 'carmen@ejemplo.com');
        await usuario.click(screen.getByRole('button', { name: 'Guardar' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe un paciente con ese email');
        expect(onCorregido).not.toHaveBeenCalled();
        expect(onCerrar).not.toHaveBeenCalled();
    });

    it('Cancelar la cierra sin llamar al backend', async () => {
        const usuario = userEvent.setup();
        const { onCerrar } = dibujar();

        await usuario.click(screen.getByRole('button', { name: 'Cancelar' }));

        expect(onCerrar).toHaveBeenCalled();
        expect(pacientesApi.corregirCorreo).not.toHaveBeenCalled();
    });
});
