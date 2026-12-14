import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminMedicoEditarPage from '@/pages/AdminMedicoEditarPage';
import { medicosApi } from '@/api/medicosApi';
import { useAuth } from '@/hooks/useAuth';
import { cuenta, sesion } from '@/test/sesion';
import type { MedicoDetalle } from '@/types/medico.types';

// El backend es simulado (vi.mock), y también la sesión.
vi.mock('@/api/medicosApi', () => ({ medicosApi: { detallar: vi.fn(), actualizar: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

// Como lo manda el backend: V1 deja el número y el complemento de la dirección en null.
const MEDICO: MedicoDetalle = {
    id: 5,
    nombre: 'Ana Torres',
    email: 'ana.torres@ejemplo.com',
    telefono: '987654321',
    documento: '40123456',
    especialidad: 'CARDIOLOGIA',
    direccion: {
        calle: 'Av. Arequipa',
        numero: null,
        complemento: null,
        barrio: 'Miraflores',
        ciudad: 'Lima',
        codigo_postal: '15074',
        estado: 'Lima',
    },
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

const dibujar = () => {
    vi.mocked(useAuth).mockReturnValue(sesion(cuenta('ADMINISTRADOR')));
    render(
        <MemoryRouter initialEntries={['/admin/medicos/5']}>
            <Routes>
                <Route path="/admin/medicos/:idMedico" element={<AdminMedicoEditarPage />} />
            </Routes>
        </MemoryRouter>
    );
};

// Escribe en un campo desde cero, como quien borra lo que había y escribe otra cosa.
const reemplazar = async (usuario: ReturnType<typeof userEvent.setup>, campo: HTMLElement, texto: string) => {
    await usuario.clear(campo);
    await usuario.type(campo, texto);
};

// El administrador corrige los datos de un médico (docs/adr/0022).
describe('AdminMedicoEditarPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(medicosApi.detallar).mockResolvedValue(MEDICO);
    });

    it('muestra los datos del médico: el DNI y el correo para leer, y lo demás para corregir', async () => {
        dibujar();

        expect(await screen.findByRole('textbox', { name: 'Nombre completo' })).toHaveValue('Ana Torres');
        expect(medicosApi.detallar).toHaveBeenCalledWith(5);
        expect(screen.getByRole('combobox', { name: 'Especialidad' })).toHaveValue('CARDIOLOGIA');
        expect(screen.getByRole('textbox', { name: 'Teléfono' })).toHaveValue('987654321');
        expect(screen.getByRole('textbox', { name: 'Calle / Av.' })).toHaveValue('Av. Arequipa');
        // El número llegó en null, y el formulario lo muestra vacío.
        expect(screen.getByRole('textbox', { name: 'Número (opcional)' })).toHaveValue('');
        // El DNI y el correo se leen, pero no son campos.
        expect(screen.getByText('40123456')).toBeInTheDocument();
        expect(screen.getByText('ana.torres@ejemplo.com')).toBeInTheDocument();
        expect(screen.queryByRole('textbox', { name: /DNI|Correo/ })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Volver a médicos' })).toHaveAttribute('href', '/admin/medicos');
    });

    it('al guardar, manda la ficha completa y avisa', async () => {
        vi.mocked(medicosApi.actualizar).mockResolvedValue({
            ...MEDICO,
            nombre: 'Ana Torres Ríos',
            telefono: '912345678',
            especialidad: 'DERMATOLOGIA',
        });
        const usuario = userEvent.setup();
        dibujar();

        const nombre = await screen.findByRole('textbox', { name: 'Nombre completo' });
        await reemplazar(usuario, nombre, 'Ana Torres Ríos ');
        await usuario.selectOptions(screen.getByRole('combobox', { name: 'Especialidad' }), 'Dermatología');
        await reemplazar(usuario, screen.getByRole('textbox', { name: 'Teléfono' }), '912345678');
        await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(medicosApi.actualizar).toHaveBeenCalledWith(5, {
            nombre: 'Ana Torres Ríos ',
            especialidad: 'DERMATOLOGIA',
            telefono: '912345678',
            // El número y el complemento, que llegaron en null, van como texto vacío.
            direccion: { ...MEDICO.direccion, numero: '', complemento: '' },
        });
        expect(await screen.findByRole('status')).toHaveTextContent('Se guardaron los datos de Ana Torres Ríos');
        // El formulario queda con lo que guardó el backend, que quita los espacios de los lados (Medico.actualizar).
        expect(nombre).toHaveValue('Ana Torres Ríos');
    });

    it('con un dato mal escrito no guarda, y dice por qué', async () => {
        const usuario = userEvent.setup();
        dibujar();

        const nombre = await screen.findByRole('textbox', { name: 'Nombre completo' });
        await usuario.clear(nombre);
        await reemplazar(usuario, screen.getByRole('textbox', { name: 'Teléfono' }), '87654321');
        await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        // Los mismos avisos que el alta de médicos (datosPersonalesSchema).
        expect(await screen.findByText('Mínimo 3 caracteres')).toBeInTheDocument();
        expect(nombre).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByText('Debe empezar con 9 y tener 9 dígitos')).toBeInTheDocument();
        expect(medicosApi.actualizar).not.toHaveBeenCalled();
    });

    it('avisa que la especialidad no cambia con consultas programadas, y muestra el mensaje del backend', async () => {
        const mensaje = 'No se puede cambiar la especialidad mientras el médico tenga consultas programadas';
        vi.mocked(medicosApi.actualizar).mockRejectedValue(rechazo(mensaje));
        const usuario = userEvent.setup();
        dibujar();

        const especialidad = await screen.findByRole('combobox', { name: 'Especialidad' });
        expect(especialidad).toHaveAccessibleDescription('No cambia si el médico tiene consultas programadas.');
        await usuario.selectOptions(especialidad, 'Dermatología');
        await usuario.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('si no se puede cargar al médico, lo dice', async () => {
        vi.mocked(medicosApi.detallar).mockRejectedValue(rechazo('El médico está suspendido o dado de baja'));
        dibujar();

        expect(await screen.findByRole('alert')).toHaveTextContent('El médico está suspendido o dado de baja');
        expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
    });
});
