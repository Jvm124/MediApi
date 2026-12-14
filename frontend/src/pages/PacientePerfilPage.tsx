import { useEffect, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { NAV_PACIENTE } from '@/components/dashboard/navPaciente';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Dato from '@/components/ui/Dato';
import CompletarFechaDeNacimiento from '@/components/dashboard/CompletarFechaDeNacimiento';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { pacientesApi } from '@/api/pacientesApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { diaParaLeer } from '@/utils/dias';
import { direccionDelFormulario } from '@/schemas/direccionSchema';
import { perfilPacienteSchema, type PerfilPacienteFormData } from '@/schemas/perfilPacienteSchema';
import type { PacienteDetalle } from '@/types/paciente.types';

// Lo que muestra el formulario al abrir: el teléfono y la dirección de la ficha. La tabla (V2) deja guardar el
// teléfono en null, como el número y el complemento, y el formulario necesita texto (direccionDelFormulario).
const valoresDelFormulario = (ficha: PacienteDetalle): PerfilPacienteFormData => ({
    telefono: ficha.telefono ?? '',
    direccion: direccionDelFormulario(ficha.direccion),
});

// «Mi perfil» del paciente (docs/adr/0017): ve su nombre, su DNI y su correo, y corrige su teléfono y su dirección.
// El nombre va con el DNI, y el correo es con el que entra: los tres solo se leen. La fecha de nacimiento también;
// quien se registró antes de que se pidiera la completa aquí, una sola vez (docs/adr/0019).
const PacientePerfilPage = () => {
    const [ficha, setFicha] = useState<PacienteDetalle | null>(null);
    const [loadError, setLoadError] = useState('');
    const [formError, setFormError] = useState('');
    const [formOk, setFormOk] = useState('');
    const [fechaOk, setFechaOk] = useState('');

    // El formulario entero va al FormProvider de la dirección: CamposDireccion toma de ahí register y los errores.
    const formulario = useForm<PerfilPacienteFormData>({ resolver: zodResolver(perfilPacienteSchema) });
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = formulario;

    // Carga la ficha al abrir la página. Como en el perfil del médico, el estado solo cambia cuando llega la
    // respuesta, y no nada más montarse (regla react-hooks/set-state-in-effect).
    useEffect(() => {
        pacientesApi.miPerfil()
            .then((datos) => {
                reset(valoresDelFormulario(datos));
                setFicha(datos);
            })
            .catch((err) => setLoadError(getErrorMessage(err, 'No se pudieron cargar tus datos')));
    }, [reset]);

    const onSubmit = async (datos: PerfilPacienteFormData) => {
        setFormError('');
        setFormOk('');
        try {
            await pacientesApi.actualizarPerfil(datos);
            setFormOk('Tus datos se guardaron');
        } catch (err) {
            setFormError(getErrorMessage(err, 'No se pudieron guardar tus datos'));
        }
    };

    return (
        <DashboardLayout title="Mi perfil" navItems={NAV_PACIENTE}>
            {loadError ? (
                <p className="text-red-500 text-sm" role="alert">{loadError}</p>
            ) : !ficha ? (
                <Spinner />
            ) : (
                <Card className="p-6 max-w-2xl">
                    <h2 className="text-lg font-semibold mb-4">Mis datos</h2>
                    <dl className="grid gap-4 sm:grid-cols-3 mb-6">
                        <Dato titulo="Nombre" valor={ficha.nombre} />
                        <Dato titulo="DNI" valor={ficha.documento} />
                        <Dato titulo="Correo" valor={ficha.email} />
                        {ficha.fechaNacimiento && (
                            <Dato titulo="Fecha de nacimiento" valor={diaParaLeer(ficha.fechaNacimiento)} />
                        )}
                    </dl>

                    {!ficha.fechaNacimiento && (
                        <CompletarFechaDeNacimiento
                            onCompletada={(fichaConFecha) => {
                                setFicha(fichaConFecha);
                                setFechaOk('Tu fecha de nacimiento se guardó');
                            }}
                        />
                    )}
                    {/* Como el aviso de abajo, la caja está antes que el aviso, para que el lector de pantalla lo lea:
                        desde que se pide la fecha. A quien ya la tenía no se le pide, y no hace falta. */}
                    {(!ficha.fechaNacimiento || fechaOk) && (
                        <div role="status">{fechaOk && <p className="mb-6 text-green-700 text-sm">{fechaOk}</p>}</div>
                    )}

                    <p className="text-sm text-gray-500 mb-4">Puedes cambiar tu teléfono y tu dirección.</p>
                    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2" noValidate>
                        <div className="md:col-span-2">
                            {/* Con los datos cargados, el nombre de cada campo va arriba (CamposDireccion). */}
                            <Input
                                label="Teléfono"
                                maxLength={9}
                                inputMode="numeric"
                                {...register('telefono')}
                                error={errors.telefono?.message}
                            />
                        </div>

                        <div className="md:col-span-2 pt-2 text-sm font-semibold text-gray-500">Dirección</div>
                        <FormProvider {...formulario}>
                            <CamposDireccion conEtiquetas />
                        </FormProvider>

                        {formError && (
                            <p className="md:col-span-2 text-red-500 text-sm" role="alert">{formError}</p>
                        )}

                        <div className="md:col-span-2">
                            <Button type="submit" isLoading={isSubmitting}>Guardar cambios</Button>
                        </div>
                    </form>

                    {/* Con role="status", el lector de pantalla lee el aviso cuando aparece. La caja está siempre,
                        aunque vacía: si naciera junto con el aviso, algunos lectores no lo leerían. */}
                    <div role="status">{formOk && <p className="mt-4 text-green-700 text-sm">{formOk}</p>}</div>
                </Card>
            )}
        </DashboardLayout>
    );
};

export default PacientePerfilPage;
