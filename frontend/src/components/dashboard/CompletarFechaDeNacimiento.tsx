import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { pacientesApi } from '@/api/pacientesApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { hoy } from '@/utils/dias';
import { PRIMER_DIA_DE_NACIMIENTO } from '@/schemas/datosPersonalesSchema';
import {
    completarFechaDeNacimientoSchema,
    type CompletarFechaDeNacimientoFormData,
} from '@/schemas/perfilPacienteSchema';
import type { PacienteDetalle } from '@/types/paciente.types';

interface Props {
    // Recibe la ficha que devuelve el backend, ya con la fecha.
    onCompletada: (ficha: PacienteDetalle) => void;
}

// En «Mi perfil», para quien se registró antes de que se pidiera la fecha de nacimiento (docs/adr/0019): la completa
// una sola vez. Después se ve en «Mis datos», como el DNI, y ya no se cambia desde aquí.
const CompletarFechaDeNacimiento = ({ onCompletada }: Props) => {
    const idDelTitulo = useId();
    const [error, setError] = useState('');
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<CompletarFechaDeNacimientoFormData>({
        resolver: zodResolver(completarFechaDeNacimientoSchema),
        defaultValues: { fechaNacimiento: '' },
    });

    const onSubmit = async ({ fechaNacimiento }: CompletarFechaDeNacimientoFormData) => {
        setError('');
        try {
            onCompletada(await pacientesApi.completarFechaDeNacimiento(fechaNacimiento));
        } catch (err) {
            setError(getErrorMessage(err, 'No se pudo guardar tu fecha de nacimiento'));
        }
    };

    return (
        <section aria-labelledby={idDelTitulo} className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <h3 id={idDelTitulo} className="text-sm font-semibold text-gray-900">
                Falta tu fecha de nacimiento
            </h3>
            <p className="mt-1 mb-3 text-sm text-gray-700">
                Te registraste antes de que la pidiéramos. Revísala bien: después ya no se cambia desde aquí.
            </p>
            {/* En una fila desde 640 px: el botón baja lo que ocupa el nombre del campo (mt-6), para quedar a la
                altura del calendario aunque debajo aparezca un aviso. */}
            <form
                onSubmit={handleSubmit(onSubmit)}
                className="flex flex-col gap-3 sm:flex-row sm:items-start"
                noValidate
            >
                <div className="sm:w-56">
                    <Input
                        type="date"
                        label="Fecha de nacimiento"
                        // Blanco, como los demás campos: sobre el fondo del aviso se ve que es para llenar.
                        className="bg-white"
                        min={PRIMER_DIA_DE_NACIMIENTO}
                        max={hoy()}
                        {...register('fechaNacimiento')}
                        error={errors.fechaNacimiento?.message}
                    />
                </div>
                <Button type="submit" isLoading={isSubmitting} className="sm:mt-6">
                    Guardar fecha
                </Button>
            </form>
            {error && (
                <p className="mt-2 text-sm text-red-500" role="alert">
                    {error}
                </p>
            )}
        </section>
    );
};

export default CompletarFechaDeNacimiento;
