import { useEffect, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, UserCog } from 'lucide-react';
import DashboardLayout, { type NavItem } from '@/components/dashboard/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { medicosApi } from '@/api/medicosApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { perfilMedicoSchema, type PerfilMedicoFormData } from '@/schemas/perfilMedicoSchema';

const nav: NavItem[] = [
    { label: 'Mi agenda', to: '/medico', icon: CalendarDays },
    { label: 'Mi perfil', to: '/medico/perfil', icon: UserCog },
];

const MedicoPerfilPage = () => {
    const [loading, setLoading] = useState(true);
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

    // Carga el perfil al abrir la página. El estado solo cambia dentro de then, catch y finally,
    // cuando ya llegó la respuesta, y no nada más montarse (regla react-hooks/set-state-in-effect).
    useEffect(() => {
        medicosApi.miPerfil()
            .then((perfil) => reset({ telefono: perfil.telefono, direccion: perfil.direccion }))
            .catch((err) => setLoadError(getErrorMessage(err, 'No se pudo cargar tu perfil')))
            .finally(() => setLoading(false));
    }, [reset]);

    const onSubmit = async (data: PerfilMedicoFormData) => {
        setFormError('');
        setFormOk('');
        try {
            await medicosApi.actualizarPerfil(data);
            setFormOk('Perfil actualizado');
        } catch (err) {
            setFormError(getErrorMessage(err, 'No se pudo actualizar el perfil'));
        }
    };

    return (
        <DashboardLayout title="Mi perfil" navItems={nav}>
            {loading ? (
                <Spinner />
            ) : loadError ? (
                <p className="text-red-500 text-sm">{loadError}</p>
            ) : (
                <Card className="p-6 max-w-2xl">
                    <h2 className="text-lg font-semibold mb-1">Editar mi perfil</h2>
                    <p className="text-sm text-gray-500 mb-4">Solo puedes cambiar tu teléfono y dirección.</p>

                    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-2" noValidate>
                        <div className="md:col-span-2">
                            <Input placeholder="Teléfono" {...register('telefono')} error={errors.telefono?.message} />
                        </div>

                        <div className="md:col-span-2 pt-2 text-sm font-semibold text-gray-500">Dirección</div>
                        <FormProvider {...formulario}>
                            <CamposDireccion />
                        </FormProvider>

                        {formError && <p className="md:col-span-2 text-red-500 text-sm">{formError}</p>}
                        {formOk && <p className="md:col-span-2 text-green-600 text-sm">{formOk}</p>}

                        <div className="md:col-span-2">
                            <Button type="submit" isLoading={isSubmitting}>Guardar cambios</Button>
                        </div>
                    </form>
                </Card>
            )}
        </DashboardLayout>
    );
};

export default MedicoPerfilPage;
