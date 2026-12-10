import { useEffect, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { NAV_PACIENTE } from '@/components/dashboard/navPaciente';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { pacientesApi } from '@/api/pacientesApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { perfilPacienteSchema, type PerfilPacienteFormData } from '@/schemas/perfilPacienteSchema';
import type { PacienteDetalle } from '@/types/paciente.types';

// Lo que muestra el formulario al abrir: el teléfono y la dirección de la ficha. La tabla (V2) deja guardar el
// teléfono, el número y el complemento en null, y el backend los manda así. El formulario necesita texto: con un
// null, zod rechazaría un campo que se ve vacío.
const valoresDelFormulario = (ficha: PacienteDetalle): PerfilPacienteFormData => ({
    telefono: ficha.telefono ?? '',
    direccion: {
        ...ficha.direccion,
        numero: ficha.direccion.numero ?? '',
        complemento: ficha.direccion.complemento ?? '',
    },
});

// Un dato de la ficha que el paciente ve, pero no cambia desde aquí.
const Dato = ({ titulo, valor }: { titulo: string; valor: string }) => (
    <div>
        <dt className="text-xs font-semibold text-gray-500">{titulo}</dt>
        <dd className="mt-1 text-sm text-gray-900 break-words">{valor}</dd>
    </div>
);

// «Mi perfil» del paciente (docs/adr/0017): ve su nombre, su DNI y su correo, y corrige su teléfono y su dirección.
// El nombre va con el DNI, y el correo es con el que entra: los tres solo se leen.
const PacientePerfilPage = () => {
    const [ficha, setFicha] = useState<PacienteDetalle | null>(null);
    const [loadError, setLoadError] = useState('');
    const [formError, setFormError] = useState('');
    const [formOk, setFormOk] = useState('');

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
                    </dl>

                    <p className="text-sm text-gray-500 mb-4">Puedes cambiar tu teléfono y tu dirección.</p>
                    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2" noValidate>
                        <div className="md:col-span-2">
                            <Input
                                placeholder="Teléfono"
                                maxLength={9}
                                inputMode="numeric"
                                {...register('telefono')}
                                error={errors.telefono?.message}
                            />
                        </div>

                        <div className="md:col-span-2 pt-2 text-sm font-semibold text-gray-500">Dirección</div>
                        <FormProvider {...formulario}>
                            <CamposDireccion />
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
