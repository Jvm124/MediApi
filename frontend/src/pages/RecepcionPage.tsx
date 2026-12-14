import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Search, Users } from 'lucide-react';
import DashboardLayout, { type NavItem } from '@/components/dashboard/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import Paginacion from '@/components/ui/Paginacion';
import CodigoWebDialog from '@/components/dashboard/CodigoWebDialog';
import CorregirCorreoDialog from '@/components/dashboard/CorregirCorreoDialog';
import { pacientesApi } from '@/api/pacientesApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { altaMostradorSchema, type AltaMostradorFormData } from '@/schemas/altaMostradorSchema';
import { PRIMER_DIA_DE_NACIMIENTO } from '@/schemas/datosPersonalesSchema';
import { hoy } from '@/utils/dias';
import type { Page } from '@/types/usuario.types';
import type { PacienteDetalle, PacienteLista } from '@/types/paciente.types';

const nav: NavItem[] = [{ label: 'Pacientes', to: '/recepcion', icon: Users }];

// El formulario vacío. Se le pasa a reset() a propósito: sin valores, reset() vacía los campos con el
// form.reset() del navegador, que React no ve. Si luego se pega (o el navegador autocompleta) el mismo valor
// que había antes, React no avisa del cambio y el formulario da el campo por vacío.
const FORMULARIO_VACIO: AltaMostradorFormData = {
    nombre: '',
    documento: '',
    fechaNacimiento: '',
    telefono: '',
    email: '',
    direccion: { calle: '', numero: '', complemento: '', barrio: '', ciudad: '', codigo_postal: '', estado: '' },
};

// Los enlaces y botones de acción: texto azul que se subraya al pasar el ratón.
const ACCION = 'whitespace-nowrap text-sm font-medium text-primary hover:underline';

// Cuánto se espera, después de la última tecla, para buscar (docs/adr/0018). Así se pide la lista una vez por
// búsqueda, y no una vez por letra.
const ESPERA_AL_BUSCAR = 300;

// La caja de búsqueda, con el mismo aspecto que la de «Mis citas» del paciente.
const CAJA_DE_BUSQUEDA =
    'w-full bg-blue-100 rounded-full pl-10 pr-4 py-2 focus:outline-hidden focus:ring-2 focus:ring-primary';

// El contador de la lista: cuántos hay en total o, si se buscó algo, cuántos coinciden.
const contarPacientes = (total: number, buscado: string) => {
    if (!buscado) return `${total} en total`;
    return total === 1 ? '1 encontrado' : `${total} encontrados`;
};

// Lo que recepción puede hacer con cada paciente de la lista. Si no caben en una línea, bajan a la siguiente. Quien
// ya tiene cuenta web no necesita el código para activarla: en vez del botón, se dice que ya la tiene.
const AccionesDelPaciente = ({ paciente, onCodigoWeb }: { paciente: PacienteLista; onCodigoWeb: () => void }) => (
    <div className="flex flex-wrap justify-end gap-x-4 gap-y-1">
        <Link to={`/recepcion/reservar/${paciente.id}`} className={ACCION}>
            Reservar
        </Link>
        <Link to={`/recepcion/consultas/${paciente.id}`} className={ACCION}>
            Ver consultas
        </Link>
        {paciente.tieneCuentaWeb ? (
            <span className="whitespace-nowrap text-sm text-gray-500">Tiene cuenta web</span>
        ) : (
            <button type="button" onClick={onCodigoWeb} className={ACCION}>
                Código web
            </button>
        )}
    </div>
);

// El correo del paciente. Si todavía no tiene cuenta web, recepción lo puede corregir (docs/adr/0012). Si ya la
// tiene, es el correo con el que entra, y no se cambia desde aquí.
const CorreoDelPaciente = ({ paciente, onCorregir }: { paciente: PacienteLista; onCorregir: () => void }) => (
    <>
        <span className="break-all">{paciente.email}</span>
        {!paciente.tieneCuentaWeb && (
            <button
                type="button"
                onClick={onCorregir}
                className={`ml-2 ${ACCION}`}
                aria-label={`Corregir el correo de ${paciente.nombre}`}
            >
                Corregir
            </button>
        )}
    </>
);

// Panel de recepción (BUG-04): la lista de pacientes y el alta por mostrador. Desde BUG-11, también el código web
// con el que un paciente de mostrador activa su cuenta web.
const RecepcionPage = () => {
    const [pacientes, setPacientes] = useState<Page<PacienteLista> | null>(null);
    const [cargando, setCargando] = useState(true);
    const [listError, setListError] = useState('');
    const [formError, setFormError] = useState('');
    // El último paciente dado de alta en el mostrador, para ofrecerle su código web.
    const [registrado, setRegistrado] = useState<PacienteDetalle | null>(null);
    // El paciente cuyo código web se está generando o mostrando.
    const [pacienteDelCodigo, setPacienteDelCodigo] = useState<PacienteLista | PacienteDetalle | null>(null);
    // El paciente sin cuenta web cuyo correo se está corrigiendo (docs/adr/0012).
    const [pacienteDelCorreo, setPacienteDelCorreo] = useState<PacienteLista | null>(null);
    // La búsqueda (docs/adr/0018): lo que está escrito en la caja, y el texto de la lista que se ve, que llega un
    // momento después.
    const [buscar, setBuscar] = useState('');
    const [buscado, setBuscado] = useState('');
    // La lista que se pide: la página y el texto. vez cambia en cada pedido, para poder pedir la misma página otra vez.
    const [consulta, setConsulta] = useState({ pagina: 0, texto: '', vez: 0 });
    // La búsqueda que espera a que se deje de escribir.
    const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // El formulario entero va al FormProvider de la dirección: CamposDireccion toma de ahí register y los errores.
    const formulario = useForm<AltaMostradorFormData>({
        resolver: zodResolver(altaMostradorSchema),
        defaultValues: FORMULARIO_VACIO,
    });
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = formulario;

    // Pide la página de pacientes cada vez que cambia la consulta. El estado solo cambia en los callbacks, cuando
    // llega la respuesta: así el efecto no cambia el estado de forma síncrona (la regla
    // react-hooks/set-state-in-effect). Las respuestas pueden llegar en otro orden que las peticiones: si mientras
    // tanto se pidió otra página u otra búsqueda, React limpia este efecto (vigente pasa a false) y la respuesta,
    // ya vieja, se descarta.
    useEffect(() => {
        let vigente = true;
        pacientesApi
            .listar(consulta.pagina, consulta.texto)
            .then((page) => {
                if (!vigente) return;
                setPacientes(page);
                setBuscado(consulta.texto.trim());
                setListError('');
            })
            .catch((err) => {
                if (vigente) setListError(getErrorMessage(err, 'No se pudieron cargar los pacientes'));
            })
            .finally(() => {
                if (vigente) setCargando(false);
            });
        return () => {
            vigente = false;
        };
    }, [consulta]);

    // Si se sale de la página con una búsqueda esperando, ya no se hace.
    useEffect(() => () => clearTimeout(espera.current), []);

    // Pide la lista otra vez: esa página, con ese texto.
    const pedir = (pagina: number, texto: string) => {
        setCargando(true);
        setConsulta((actual) => ({ pagina, texto, vez: actual.vez + 1 }));
    };

    // Las páginas siguen con la misma búsqueda.
    const irAPagina = (pagina: number) => pedir(pagina, consulta.texto);

    // Cada tecla vuelve a empezar la espera: se busca cuando se deja de escribir, desde la primera página.
    const alEscribir = (texto: string) => {
        setBuscar(texto);
        clearTimeout(espera.current);
        espera.current = setTimeout(() => pedir(0, texto), ESPERA_AL_BUSCAR);
    };

    // Con el correo corregido se vuelve a pedir la página que se estaba viendo. Si es el paciente que se acaba de dar
    // de alta, su aviso se queda con la ficha nueva: así su código web muestra el correo corregido.
    const alCorregirCorreo = (corregido: PacienteDetalle) => {
        setRegistrado((actual) => (actual?.id === corregido.id ? corregido : actual));
        irAPagina(pacientes?.page.number ?? 0);
    };

    const onSubmit = async (data: AltaMostradorFormData) => {
        setFormError('');
        setRegistrado(null);
        try {
            setRegistrado(await pacientesApi.registrarEnMostrador(data));
            reset(FORMULARIO_VACIO);
            // Se vuelve a pedir la página que se estaba viendo; el nuevo puede estar en otra, porque van por nombre.
            irAPagina(pacientes?.page.number ?? 0);
        } catch (err) {
            setFormError(getErrorMessage(err, 'No se pudo registrar al paciente'));
        }
    };

    return (
        <DashboardLayout title="Recepción" navItems={nav}>
            <div className="grid gap-6 lg:grid-cols-3">
                <Card className="p-6 lg:col-span-2 h-fit">
                    <div className="flex items-baseline justify-between gap-4 mb-4">
                        <h2 className="text-lg font-semibold">Pacientes</h2>
                        {pacientes && (
                            <span className="text-sm text-gray-500">
                                {contarPacientes(pacientes.page.totalElements, buscado)}
                            </span>
                        )}
                    </div>

                    {/* La misma caja que «Mis citas» del paciente, pero esta busca en el backend (docs/adr/0018). */}
                    <div className="relative mb-4">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input
                            type="search"
                            value={buscar}
                            onChange={(e) => alEscribir(e.target.value)}
                            placeholder="Buscar por nombre o DNI"
                            aria-label="Buscar por nombre o DNI"
                            className={CAJA_DE_BUSQUEDA}
                        />
                    </div>

                    {listError && (
                        <p className="text-red-500 text-sm mb-4" role="alert">
                            {listError}
                        </p>
                    )}

                    {!pacientes ? (
                        cargando && (
                            <div className="flex items-center gap-2 text-gray-500 text-sm">
                                <Spinner /> Cargando…
                            </div>
                        )
                    ) : pacientes.content.length === 0 ? (
                        <p className="text-gray-500 text-sm">
                            {buscado ? `Ningún paciente coincide con «${buscado}».` : 'Todavía no hay pacientes.'}
                        </p>
                    ) : (
                        <div className={cargando ? 'opacity-60' : ''}>
                            <table className="w-full text-sm hidden md:table">
                                <thead>
                                <tr className="text-left text-gray-500 border-b border-gray-200">
                                    <th className="py-2 pr-4 font-medium">Paciente</th>
                                    <th className="py-2 pr-4 font-medium">Correo</th>
                                    <th className="py-2 pr-4 font-medium">Teléfono</th>
                                    <th className="py-2 text-right font-medium">Acciones</th>
                                </tr>
                                </thead>
                                <tbody>
                                {pacientes.content.map((p) => (
                                    <tr key={p.id} className="border-b border-gray-100 last:border-0">
                                        {/* El DNI va debajo del nombre, como en las tarjetas del celular. */}
                                        <td className="py-3 pr-4">
                                            <p>{p.nombre}</p>
                                            <p className="whitespace-nowrap text-xs text-gray-500 tabular-nums">
                                                DNI {p.documento}
                                            </p>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <CorreoDelPaciente
                                                paciente={p}
                                                onCorregir={() => setPacienteDelCorreo(p)}
                                            />
                                        </td>
                                        <td className="py-3 pr-4">{p.telefono}</td>
                                        <td className="py-3 text-right">
                                            <AccionesDelPaciente
                                                paciente={p}
                                                onCodigoWeb={() => setPacienteDelCodigo(p)}
                                            />
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>

                            <div className="md:hidden space-y-3">
                                {pacientes.content.map((p) => (
                                    <div key={p.id} className="border border-gray-200 rounded-xl p-4">
                                        <p className="font-semibold">{p.nombre}</p>
                                        <p className="text-sm text-gray-500 tabular-nums">DNI {p.documento}</p>
                                        <p className="text-sm text-gray-500">
                                            <CorreoDelPaciente
                                                paciente={p}
                                                onCorregir={() => setPacienteDelCorreo(p)}
                                            />
                                        </p>
                                        <p className="text-sm text-gray-500">{p.telefono}</p>
                                        <div className="mt-2">
                                            <AccionesDelPaciente
                                                paciente={p}
                                                onCodigoWeb={() => setPacienteDelCodigo(p)}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <Paginacion
                                pagina={pacientes.page.number}
                                totalPaginas={pacientes.page.totalPages}
                                onCambiar={irAPagina}
                                deshabilitada={cargando}
                            />
                        </div>
                    )}
                </Card>

                <Card className="p-6 h-fit">
                    <h2 className="text-lg font-semibold">Alta por mostrador</h2>
                    <p className="text-sm text-gray-500 mb-4">El paciente queda registrado sin cuenta web.</p>

                    {/* autoComplete off: el navegador no debe proponer los datos de quien atiende el mostrador */}
                    <form
                        onSubmit={handleSubmit(onSubmit)}
                        className="flex flex-col gap-4"
                        autoComplete="off"
                        noValidate
                    >
                        <Input
                            placeholder="Nombre completo"
                            {...register('nombre')}
                            error={errors.nombre?.message}
                        />
                        <Input
                            placeholder="DNI"
                            maxLength={8}
                            inputMode="numeric"
                            {...register('documento')}
                            error={errors.documento?.message}
                        />
                        {/* El calendario no muestra un placeholder, así que este campo lleva su nombre arriba. */}
                        <Input
                            type="date"
                            label="Fecha de nacimiento"
                            min={PRIMER_DIA_DE_NACIMIENTO}
                            max={hoy()}
                            {...register('fechaNacimiento')}
                            error={errors.fechaNacimiento?.message}
                        />
                        <Input
                            placeholder="Teléfono"
                            maxLength={9}
                            inputMode="numeric"
                            {...register('telefono')}
                            error={errors.telefono?.message}
                        />
                        <Input
                            type="email"
                            placeholder="Correo electrónico"
                            {...register('email')}
                            error={errors.email?.message}
                        />

                        <p className="font-semibold text-sm border-t pt-4">Dirección</p>
                        <FormProvider {...formulario}>
                            <CamposDireccion />
                        </FormProvider>

                        {formError && (
                            <p className="text-red-500 text-sm" role="alert">
                                {formError}
                            </p>
                        )}
                        {registrado && (
                            <div className="text-sm">
                                <p className="text-green-600">Paciente {registrado.nombre} registrado</p>
                                <button
                                    type="button"
                                    onClick={() => setPacienteDelCodigo(registrado)}
                                    className={ACCION}
                                >
                                    Generar su código web
                                </button>
                            </div>
                        )}

                        <Button type="submit" isLoading={isSubmitting}>
                            Registrar paciente
                        </Button>
                    </form>
                </Card>
            </div>

            {/* Una sola ventana para la lista y para el alta, así que va fuera de las dos tarjetas. */}
            {pacienteDelCodigo && (
                <CodigoWebDialog paciente={pacienteDelCodigo} onCerrar={() => setPacienteDelCodigo(null)} />
            )}
            {pacienteDelCorreo && (
                <CorregirCorreoDialog
                    paciente={pacienteDelCorreo}
                    onCorregido={alCorregirCorreo}
                    onCerrar={() => setPacienteDelCorreo(null)}
                />
            )}
        </DashboardLayout>
    );
};

export default RecepcionPage;
