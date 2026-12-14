import { useEffect, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, UserCog } from 'lucide-react';
import DashboardLayout, { type NavItem } from '@/components/dashboard/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Dato from '@/components/ui/Dato';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { medicosApi } from '@/api/medicosApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import { direccionDelFormulario } from '@/schemas/direccionSchema';
import { perfilMedicoSchema, type PerfilMedicoFormData } from '@/schemas/perfilMedicoSchema';
import type { MedicoDetalle } from '@/types/medico.types';

const nav: NavItem[] = [
    { label: 'Mi agenda', to: '/medico', icon: CalendarDays },
    { label: 'Mi perfil', to: '/medico/perfil', icon: UserCog },
];

// Lo que muestra el formulario al abrir: el teléfono y la dirección del médico. La tabla (V1) deja el número y el
// complemento en null, y el formulario necesita texto: antes se pasaban tal cual, y con un null no se podía guardar.
const valoresDelFormulario = (perfil: MedicoDetalle): PerfilMedicoFormData => ({
    telefono: perfil.telefono,
    direccion: direccionDelFormulario(perfil.direccion),
});

// «Mi perfil» del médico: ve su nombre, su especialidad, su DNI y su correo, y cambia su teléfono y su dirección.
// Lo demás lo cambia la administración.
const MedicoPerfilPage = () => {
    const [perfil, setPerfil] = useState<MedicoDetalle | null>(null);
    const [loadError, setLoadError] = useState('');
    const [formError, setFormError] = useState('');
    const [formOk, setFormOk] = useState('');

    // El formulario entero va al FormProvider de la dirección: CamposDireccion toma de ahí register y los errores.
    const formulario = useForm<PerfilMedicoFormData>({ resolver: zodResolver(perfilMedicoSchema) });
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = formulario;

    // Carga el perfil al abrir la página. El estado solo cambia dentro de then y catch, cuando ya llegó la
    // respuesta, y no nada más montarse (regla react-hooks/set-state-in-effect).
    useEffect(() => {
        medicosApi.miPerfil()
            .then((datos) => {
                reset(valoresDelFormulario(datos));
                setPerfil(datos);
            })
            .catch((err) => setLoadError(getErrorMessage(err, 'No se pudo cargar tu perfil')));
    }, [reset]);

    const onSubmit = async (datos: PerfilMedicoFormData) => {
        setFormError('');
        setFormOk('');
        try {
            await medicosApi.actualizarPerfil(datos);
            setFormOk('Tus datos se guardaron');
        } catch (err) {
            setFormError(getErrorMessage(err, 'No se pudieron guardar tus datos'));
        }
    };

    return (
        <DashboardLayout title="Mi perfil" navItems={nav}>
            {loadError ? (
                <p className="text-red-500 text-sm" role="alert">{loadError}</p>
            ) : !perfil ? (
                <Spinner />
            ) : (
                <Card className="p-6 max-w-2xl">
                    <h2 className="text-lg font-semibold mb-4">Mis datos</h2>
                    <dl className="grid gap-4 sm:grid-cols-2 mb-6">
                        <Dato titulo="Nombre" valor={perfil.nombre} />
                        <Dato titulo="Especialidad" valor={ESPECIALIDAD_TEXTO[perfil.especialidad]} />
                        <Dato titulo="DNI" valor={perfil.documento} />
                        <Dato titulo="Correo" valor={perfil.email} />
                    </dl>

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

                    {/* Como en el perfil del paciente: con role="status", el lector de pantalla lee el aviso cuando
                        aparece, y la caja está siempre, aunque vacía. */}
                    <div role="status">{formOk && <p className="mt-4 text-green-700 text-sm">{formOk}</p>}</div>
                </Card>
            )}
        </DashboardLayout>
    );
};

export default MedicoPerfilPage;
