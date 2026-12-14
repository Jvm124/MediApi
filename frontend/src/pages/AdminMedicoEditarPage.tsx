import { useEffect, useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { NAV_ADMIN } from '@/components/dashboard/navAdmin';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Dato from '@/components/ui/Dato';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { medicosApi } from '@/api/medicosApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { ESPECIALIDADES, ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import { direccionDelFormulario } from '@/schemas/direccionSchema';
import {
    editarMedicoSchema,
    type EditarMedicoFormData,
    type EditarMedicoFormInput,
} from '@/schemas/editarMedicoSchema';
import type { MedicoDetalle } from '@/types/medico.types';

// Lo que muestra el formulario al abrir: los datos del médico, con la dirección en texto (V1 deja el número y el
// complemento en null).
const valoresDelFormulario = (medico: MedicoDetalle): EditarMedicoFormInput => ({
    nombre: medico.nombre,
    especialidad: medico.especialidad,
    telefono: medico.telefono,
    direccion: direccionDelFormulario(medico.direccion),
});

// El administrador corrige los datos de un médico (docs/adr/0022): su nombre, su especialidad, su teléfono y su
// dirección. El DNI y el correo se ven, pero no cambian: van con su identidad y con su cuenta.
const AdminMedicoEditarPage = () => {
    const { idMedico } = useParams();
    const idEspecialidad = useId();
    const [medico, setMedico] = useState<MedicoDetalle | null>(null);
    const [loadError, setLoadError] = useState('');
    const [formError, setFormError] = useState('');
    const [formOk, setFormOk] = useState('');

    // El formulario entero va al FormProvider de la dirección: CamposDireccion toma de ahí register y los errores.
    const formulario = useForm<EditarMedicoFormInput, unknown, EditarMedicoFormData>({
        resolver: zodResolver(editarMedicoSchema),
    });
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = formulario;

    // Carga al médico al abrir la página. El estado solo cambia cuando llega la respuesta, en then y catch.
    useEffect(() => {
        medicosApi
            .detallar(Number(idMedico))
            .then((datos) => {
                reset(valoresDelFormulario(datos));
                setMedico(datos);
            })
            .catch((err) => setLoadError(getErrorMessage(err, 'No se pudieron cargar los datos del médico')));
    }, [idMedico, reset]);

    const onSubmit = async (datos: EditarMedicoFormData) => {
        setFormError('');
        setFormOk('');
        try {
            const guardado = await medicosApi.actualizar(Number(idMedico), datos);
            // El formulario queda con lo que guardó el backend, por ejemplo el nombre sin espacios a los lados.
            reset(valoresDelFormulario(guardado));
            setMedico(guardado);
            setFormOk(`Se guardaron los datos de ${guardado.nombre}`);
        } catch (err) {
            setFormError(getErrorMessage(err, 'No se pudieron guardar los datos'));
        }
    };

    const idAyuda = `${idEspecialidad}-ayuda`;
    const idAviso = `${idEspecialidad}-aviso`;

    return (
        <DashboardLayout title="Médicos" navItems={NAV_ADMIN}>
            <div className="max-w-2xl space-y-4">
                <Link
                    to="/admin/medicos"
                    className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                >
                    <ArrowLeft size={16} /> Volver a médicos
                </Link>

                <Card className="p-6">
                    {loadError ? (
                        <p className="text-red-500 text-sm" role="alert">
                            {loadError}
                        </p>
                    ) : !medico ? (
                        <div className="flex items-center gap-2 text-gray-500 text-sm">
                            <Spinner /> Cargando…
                        </div>
                    ) : (
                        <>
                            <h2 className="text-lg font-semibold mb-4">Editar médico</h2>
                            <dl className="grid gap-4 sm:grid-cols-2 mb-2">
                                <Dato titulo="DNI" valor={medico.documento} />
                                <Dato titulo="Correo" valor={medico.email} />
                            </dl>
                            <p className="text-sm text-gray-500 mb-6">
                                El DNI y el correo no cambian: van con su identidad y con su cuenta.
                            </p>

                            <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2" noValidate>
                                <div className="md:col-span-2">
                                    <Input
                                        label="Nombre completo"
                                        {...register('nombre')}
                                        error={errors.nombre?.message}
                                    />
                                </div>
                                {/* Como en Input: la etiqueta queda unida al select con useId, y la ayuda y el
                                    aviso, con aria-describedby. */}
                                <div>
                                    <label
                                        htmlFor={idEspecialidad}
                                        className="block text-sm font-medium text-gray-700 mb-1"
                                    >
                                        Especialidad
                                    </label>
                                    <select
                                        id={idEspecialidad}
                                        aria-invalid={errors.especialidad ? true : undefined}
                                        aria-describedby={errors.especialidad ? `${idAyuda} ${idAviso}` : idAyuda}
                                        {...register('especialidad')}
                                        className={`input-field ${errors.especialidad ? 'border-red-500' : ''}`}
                                    >
                                        {ESPECIALIDADES.map((especialidad) => (
                                            <option key={especialidad} value={especialidad}>
                                                {ESPECIALIDAD_TEXTO[especialidad]}
                                            </option>
                                        ))}
                                    </select>
                                    <p id={idAyuda} className="text-gray-500 text-xs mt-1">
                                        No cambia si el médico tiene consultas programadas.
                                    </p>
                                    {errors.especialidad && (
                                        <p id={idAviso} className="text-red-500 text-xs mt-1">
                                            {errors.especialidad.message}
                                        </p>
                                    )}
                                </div>
                                <Input
                                    label="Teléfono"
                                    maxLength={9}
                                    inputMode="numeric"
                                    {...register('telefono')}
                                    error={errors.telefono?.message}
                                />

                                <div className="md:col-span-2 pt-2 text-sm font-semibold text-gray-500">Dirección</div>
                                <FormProvider {...formulario}>
                                    <CamposDireccion conEtiquetas />
                                </FormProvider>

                                {formError && (
                                    <p className="md:col-span-2 text-red-500 text-sm" role="alert">
                                        {formError}
                                    </p>
                                )}

                                <div className="md:col-span-2">
                                    <Button type="submit" isLoading={isSubmitting}>
                                        Guardar cambios
                                    </Button>
                                </div>
                            </form>

                            {/* Como en los perfiles: con role="status", el lector de pantalla lee el aviso cuando
                                aparece, y la caja está siempre, aunque vacía. */}
                            <div role="status">{formOk && <p className="mt-4 text-green-700 text-sm">{formOk}</p>}</div>
                        </>
                    )}
                </Card>
            </div>
        </DashboardLayout>
    );
};

export default AdminMedicoEditarPage;
