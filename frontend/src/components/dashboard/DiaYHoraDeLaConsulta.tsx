import { useId } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import Input from '@/components/ui/Input';
import { formatFecha } from '@/utils/formatFecha';
import { HORAS_DE_CONSULTA, primerDia, ultimoDia, type ReservarFormInput } from '@/schemas/reservarSchema';

interface Props {
    register: UseFormRegister<ReservarFormInput>;
    errors: FieldErrors<ReservarFormInput>;
}

// La hora como la muestran las citas: «7:00 a. m.». La fecha da igual, solo se usa la hora.
const textoDeLaHora = (hora: string) => formatFecha(`2000-01-01T${hora}`).hora;

// El día y la hora de una consulta, en dos campos (ADR 0015). El calendario va de hoy al último día de la agenda,
// y la lista solo tiene horas en punto: así no se puede elegir un minuto que no vale. Lo usan el paciente y
// recepción.
const DiaYHoraDeLaConsulta = ({ register, errors }: Props) => {
    // useId da un id único, para que cada etiqueta apunte a su campo.
    const id = useId();

    return (
        <div className="flex flex-col gap-2">
            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${id}-dia`} className="block text-sm font-medium text-gray-700 mb-1">
                        Día
                    </label>
                    <Input
                        id={`${id}-dia`}
                        type="date"
                        min={primerDia()}
                        max={ultimoDia()}
                        {...register('dia')}
                        error={errors.dia?.message}
                    />
                </div>

                <div>
                    <label htmlFor={`${id}-hora`} className="block text-sm font-medium text-gray-700 mb-1">
                        Hora
                    </label>
                    <select
                        id={`${id}-hora`}
                        {...register('hora')}
                        className={`input-field ${errors.hora ? 'border-red-500' : ''}`}
                    >
                        <option value="" disabled>
                            Elige la hora
                        </option>
                        {HORAS_DE_CONSULTA.map((hora) => (
                            <option key={hora} value={hora}>
                                {textoDeLaHora(hora)}
                            </option>
                        ))}
                    </select>
                    {errors.hora && <p className="text-red-500 text-xs mt-1">{errors.hora.message}</p>}
                </div>
            </div>

            <p className="text-xs text-gray-500">De lunes a sábado. Cada consulta dura una hora.</p>
        </div>
    );
};

export default DiaYHoraDeLaConsulta;
