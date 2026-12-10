import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RESERVA_VACIA, ReservarFormInput, ReservarFormData, reservarSchema } from '@/schemas/reservarSchema';
import { appointmentsApi } from '@/api/appointmentsApi';
import { medicosApi, type MedicoSelect } from '@/api/medicosApi';
import DashboardLayout from '@/components/dashboard/DashboardLayout';
import { NAV_PACIENTE } from '@/components/dashboard/navPaciente';
import DiaYHoraDeLaConsulta from '@/components/dashboard/DiaYHoraDeLaConsulta';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Spinner from '@/components/ui/Spinner';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { ESPECIALIDAD_TEXTO } from '@/utils/especialidades';
import type { EstadoAlReservar } from '@/types/appointment.types';

const ReservarCitaPage = () => {
    const navigate = useNavigate();
    const [serverError, setServerError] = useState('');

    const [medicos, setMedicos] = useState<MedicoSelect[]>([]);
    const [loadingMedicos, setLoadingMedicos] = useState(true);
    const [medicosError, setMedicosError] = useState('');

    const {
        register,
        handleSubmit,
        control,
        formState: { errors, isSubmitting },
        // <Entrada (los textos del formulario), Contexto, Salida (el id del médico como número y la fecha)>
    } = useForm<ReservarFormInput, unknown, ReservarFormData>({
        resolver: zodResolver(reservarSchema),
        defaultValues: RESERVA_VACIA,
    });

    // Cuál médico está marcado ahora mismo (string, tal como lo da el radio). Se lee con useWatch: el lint
    // avisa de que watch() de useForm no es compatible con el React Compiler (react-hooks/incompatible-library).
    const selectedMedico = useWatch({ control, name: 'idMedico' });

    useEffect(() => {
        medicosApi
            .listarDisponibles()
            .then(setMedicos)
            .catch(() => setMedicosError('No se pudo cargar la lista de médicos'))
            .finally(() => setLoadingMedicos(false));
    }, []);

    const onSubmit = async (data: ReservarFormData) => {
        setServerError('');
        try {
            const reservada = await appointmentsApi.create({
                idMedico: data.idMedico,
                fecha: data.fecha,
            });
            // «Mis citas» dice qué cita se reservó: la recibe en el estado de la navegación. Antes se llegaba sin
            // ningún aviso, y no se sabía si la reserva había salido.
            const estado: EstadoAlReservar = { reservada };
            navigate('/paciente', { state: estado });
        } catch (err) {
            setServerError(getErrorMessage(err, 'No se pudo realizar la reserva'));
        }
    };

    const sinMedicos = !!medicosError || medicos.length === 0;

    return (
        // Dentro del panel del paciente, con su menú, como la reserva de recepción.
        <DashboardLayout title="Reservar cita" navItems={NAV_PACIENTE}>
            <div className="max-w-lg">
                <Card className="p-6 md:p-8">
                    <p className="text-gray-500 text-sm mb-6">Elige el médico, el día y la hora de tu consulta.</p>

                    {/* Columna: tarjetas de médicos arriba, fecha debajo */}
                    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
                        {/* Selección de médico como tarjetas */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Médico</label>

                            {loadingMedicos ? (
                                <div className="flex items-center gap-2 text-gray-500 text-sm py-2">
                                    <Spinner /> Cargando médicos…
                                </div>
                            ) : medicosError ? (
                                <p className="text-red-500 text-sm">{medicosError}</p>
                            ) : (
                                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                                    {medicos.map((m) => {
                                        const seleccionada = String(m.id) === selectedMedico;
                                        return (
                                            <label
                                                key={m.id}
                                                className={`block border rounded-xl p-4 cursor-pointer transition ${
                                                    seleccionada
                                                        ? 'border-primary ring-2 ring-primary/40 bg-blue-50'
                                                        : 'border-gray-200 hover:border-primary/60'
                                                }`}
                                            >
                                                {/* radio oculto: es lo que RHF realmente registra */}
                                                <input
                                                    type="radio"
                                                    value={m.id}
                                                    {...register('idMedico')}
                                                    className="sr-only"
                                                />
                                                <p className="font-semibold text-gray-900">{m.nombre}</p>
                                                <p className="text-sm text-gray-500">
                                                    {ESPECIALIDAD_TEXTO[m.especialidad]}
                                                </p>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}

                            {errors.idMedico && (
                                <p className="text-red-500 text-xs mt-2">{errors.idMedico.message}</p>
                            )}
                        </div>

                        {/* Día y hora, en dos campos (ADR 0015) */}
                        <DiaYHoraDeLaConsulta register={register} errors={errors} />

                        {serverError && (
                            <p className="text-red-500 text-sm text-center" role="alert">{serverError}</p>
                        )}

                        <div className="flex flex-col gap-2 mt-2">
                            <Button
                                type="submit"
                                isLoading={isSubmitting}
                                disabled={loadingMedicos || sinMedicos}
                            >
                                Reservar
                            </Button>
                            <Link to="/paciente" className="text-center text-gray-500 hover:underline text-sm">
                                Cancelar
                            </Link>
                        </div>
                    </form>
                </Card>
            </div>
        </DashboardLayout>
    );
};

export default ReservarCitaPage;
