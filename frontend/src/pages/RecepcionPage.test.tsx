import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecepcionPage from '@/pages/RecepcionPage';
import { pacientesApi } from '@/api/pacientesApi';
import type { Page } from '@/types/usuario.types';
import type { PacienteLista } from '@/types/paciente.types';

// El backend es simulado (vi.mock), y también la sesión: el panel muestra el nombre de quien entró.
vi.mock('@/api/pacientesApi', () => ({
    pacientesApi: { listar: vi.fn(), corregirCorreo: vi.fn(), generarCodigoDeActivacion: vi.fn() },
}));
vi.mock('@/hooks/useAuth', () => ({
    useAuth: () => ({ user: { id: 1, nombreCompleto: 'Recepción', rol: 'RECEPCIONISTA' }, logout: vi.fn() }),
}));

const DE_MOSTRADOR: PacienteLista = {
    id: 1,
    nombre: 'Luis Pérez',
    documento: '20000001',
    email: 'luis@ejemplo.com',
    telefono: '987654321',
    tieneCuentaWeb: false,
};
const DE_LA_WEB: PacienteLista = {
    id: 2,
    nombre: 'Carmen Díaz',
    documento: '41234567',
    email: 'carmen@ejemplo.com',
    telefono: '987654322',
    tieneCuentaWeb: true,
};

// Una página de la lista, como la responde GET /pacientes. Si hay más, totalPages lo dice.
const pagina = (pacientes: PacienteLista[], totalPages = 1): Page<PacienteLista> => ({
    content: pacientes,
    number: 0,
    size: 10,
    totalElements: pacientes.length,
    totalPages,
});

// Una respuesta que llega cuando la prueba quiere: para ver qué pasa si una búsqueda vieja responde tarde.
const respuestaPendiente = () => {
    let responder: (page: Page<PacienteLista>) => void = () => {};
    const promesa = new Promise<Page<PacienteLista>>((resolve) => {
        responder = resolve;
    });
    return { promesa, responder: (page: Page<PacienteLista>) => responder(page) };
};

const cajaDeBusqueda = () => screen.getByRole('searchbox', { name: 'Buscar por nombre o DNI' });

// La fila de la tabla de un paciente. La tabla y las tarjetas del celular están las dos en la página (jsdom no
// aplica los estilos de Tailwind que esconden una u otra), así que se busca dentro de la tabla.
const filaDe = async (nombre: string) => {
    const tabla = await screen.findByRole('table');
    return within(tabla).getByText(nombre).closest('tr') as HTMLTableRowElement;
};

const dibujar = () =>
    render(
        <MemoryRouter>
            <RecepcionPage />
        </MemoryRouter>
    );

describe('RecepcionPage', () => {
    beforeEach(() => {
        vi.mocked(pacientesApi.listar).mockReset().mockResolvedValue(pagina([DE_MOSTRADOR, DE_LA_WEB]));
        vi.mocked(pacientesApi.corregirCorreo).mockReset();
    });

    it('a quien ya tiene cuenta web no le ofrece el código ni corregir su correo', async () => {
        dibujar();
        const fila = await filaDe('Carmen Díaz');

        expect(within(fila).getByText('Tiene cuenta web')).toBeInTheDocument();
        expect(within(fila).queryByRole('button', { name: 'Código web' })).not.toBeInTheDocument();
        expect(within(fila).queryByRole('button', { name: /Corregir/ })).not.toBeInTheDocument();
    });

    it('a quien no tiene cuenta le ofrece el código web y corregir su correo', async () => {
        dibujar();
        const fila = await filaDe('Luis Pérez');

        expect(within(fila).getByRole('button', { name: 'Código web' })).toBeInTheDocument();
        expect(within(fila).getByRole('button', { name: 'Corregir el correo de Luis Pérez' })).toBeInTheDocument();
        expect(within(fila).queryByText('Tiene cuenta web')).not.toBeInTheDocument();
    });

    it('con el correo corregido, vuelve a pedir la página de la lista', async () => {
        vi.mocked(pacientesApi.corregirCorreo).mockResolvedValue({
            ...DE_MOSTRADOR,
            email: 'luis.perez@ejemplo.com',
            documento: '20000001',
            direccion: {
                calle: 'Av. Arequipa',
                barrio: 'Miraflores',
                ciudad: 'Lima',
                codigo_postal: '15074',
                estado: 'Lima',
            },
        });
        const usuario = userEvent.setup();
        dibujar();
        const fila = await filaDe('Luis Pérez');

        await usuario.click(within(fila).getByRole('button', { name: 'Corregir el correo de Luis Pérez' }));
        const ventana = screen.getByRole('dialog', { name: 'Correo de Luis Pérez' });
        const campo = within(ventana).getByPlaceholderText('Correo');
        await usuario.clear(campo);
        await usuario.type(campo, 'luis.perez@ejemplo.com');
        await usuario.click(within(ventana).getByRole('button', { name: 'Guardar' }));

        await waitFor(() => expect(pacientesApi.listar).toHaveBeenCalledTimes(2));
        expect(pacientesApi.corregirCorreo).toHaveBeenCalledWith(1, 'luis.perez@ejemplo.com');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // ----- La búsqueda (docs/adr/0018) -----

    it('la lista muestra el DNI de cada paciente', async () => {
        dibujar();
        const fila = await filaDe('Luis Pérez');

        expect(within(fila).getByText('DNI 20000001')).toBeInTheDocument();
        expect(screen.getByText('2 en total')).toBeInTheDocument();
    });

    it('busca cuando se deja de escribir: una sola vez, desde la primera página', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        vi.mocked(pacientesApi.listar).mockResolvedValue(pagina([DE_MOSTRADOR]));

        await usuario.type(cajaDeBusqueda(), 'pere');

        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'pere'));
        // La primera vez fue al abrir la página; la segunda, la búsqueda: no una por letra.
        expect(pacientesApi.listar).toHaveBeenCalledTimes(2);
        expect(await screen.findByText('1 encontrado')).toBeInTheDocument();
    });

    it('si ningún paciente coincide, lo dice', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        vi.mocked(pacientesApi.listar).mockResolvedValue(pagina([]));

        await usuario.type(cajaDeBusqueda(), 'zzz');

        expect(await screen.findByText('Ningún paciente coincide con «zzz».')).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('la página siguiente sigue con la misma búsqueda', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        vi.mocked(pacientesApi.listar).mockResolvedValue(pagina([DE_MOSTRADOR], 2));

        await usuario.type(cajaDeBusqueda(), 'pere');
        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'pere'));
        await usuario.click(await screen.findByRole('button', { name: 'Siguiente' }));

        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(1, 'pere'));
    });

    it('si una búsqueda vieja responde tarde, no pisa a la nueva', async () => {
        const usuario = userEvent.setup();
        dibujar();
        await filaDe('Luis Pérez');
        const vieja = respuestaPendiente();
        vi.mocked(pacientesApi.listar)
            .mockReturnValueOnce(vieja.promesa)
            .mockResolvedValueOnce(pagina([DE_LA_WEB]));

        await usuario.type(cajaDeBusqueda(), 'Car');
        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'Car'));
        await usuario.type(cajaDeBusqueda(), 'men');
        await waitFor(() => expect(pacientesApi.listar).toHaveBeenLastCalledWith(0, 'Carmen'));
        await screen.findByText('1 encontrado');
        // act espera a que React procese la respuesta vieja antes de mirar la lista.
        await act(async () => vieja.responder(pagina([DE_MOSTRADOR, DE_LA_WEB])));

        // La respuesta de «Car» llegó al final, pero la lista sigue siendo la de «Carmen».
        const tabla = screen.getByRole('table');
        expect(within(tabla).queryByText('Luis Pérez')).not.toBeInTheDocument();
        expect(within(tabla).getByText('Carmen Díaz')).toBeInTheDocument();
        expect(screen.getByText('1 encontrado')).toBeInTheDocument();
    });
});
