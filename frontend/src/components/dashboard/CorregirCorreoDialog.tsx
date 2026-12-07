import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { ESTILO_DIALOGO } from '@/components/dashboard/estiloDialogo';
import { pacientesApi } from '@/api/pacientesApi';
import { getErrorMessage } from '@/utils/getErrorMessage';
import { corregirCorreoSchema, type CorregirCorreoFormData } from '@/schemas/corregirCorreoSchema';
import type { PacienteDetalle } from '@/types/paciente.types';

interface Props {
    // El paciente sin cuenta web cuyo correo se corrige.
    paciente: { id: number; nombre: string; email: string };
    // Se llama con la ficha ya corregida, antes de cerrarse.
    onCorregido: (paciente: PacienteDetalle) => void;
    // Se llama al cerrarse, con un botón o con la tecla Esc.
    onCerrar: () => void;
}

// Corrige el correo de un paciente de mostrador que todavía no tiene cuenta web (docs/adr/0012): cuando la active,
// entrará con este correo. Es un <dialog> del navegador, como el del código web: showModal() lo pone delante de la
// página, lleva el foco al campo del correo y hace que Esc lo cierre.
const CorregirCorreoDialog = ({ paciente, onCorregido, onCerrar }: Props) => {
    // El elemento <dialog>, que React guarda aquí al dibujarlo (ref={setDialogo}). Va en el estado y no en un useRef
    // porque onSubmit lo usa para cerrarse, y onSubmit se le pasa a handleSubmit mientras se dibuja: con un useRef, la
    // regla react-hooks/refs del lint no lo deja.
    const [dialogo, setDialogo] = useState<HTMLDialogElement | null>(null);

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<CorregirCorreoFormData>({
        resolver: zodResolver(corregirCorreoSchema),
        defaultValues: { email: paciente.email },
    });

    // Se abre al aparecer. En desarrollo, StrictMode corre el efecto dos veces, y la segunda ya lo encuentra abierto.
    useEffect(() => {
        if (dialogo && !dialogo.open) dialogo.showModal();
    }, [dialogo]);

    // close() dispara el evento close, como Esc: los dos terminan en onCerrar.
    const cerrar = () => dialogo?.close();

    const onSubmit = async ({ email }: CorregirCorreoFormData) => {
        let corregido: PacienteDetalle;
        try {
            corregido = await pacientesApi.corregirCorreo(paciente.id, email);
        } catch (err) {
            // root: un error de todo el formulario, no de un campo. Por ejemplo, si otro paciente ya usa ese correo.
            setError('root', { message: getErrorMessage(err, 'No se pudo corregir el correo') });
            return;
        }
        onCorregido(corregido);
        cerrar();
    };

    return (
        <dialog ref={setDialogo} onClose={onCerrar} aria-labelledby="corregir-correo-titulo" className={ESTILO_DIALOGO}>
            <h2 id="corregir-correo-titulo" className="text-lg font-semibold">
                Correo de {paciente.nombre}
            </h2>
            <p className="mt-2 text-sm text-gray-600">
                Cuando active su cuenta web, entrará con este correo. Escríbelo como te lo diga el paciente.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-4" noValidate>
                <Input type="email" placeholder="Correo" {...register('email')} error={errors.email?.message} />
                {errors.root && (
                    <p className="mt-4 text-sm text-red-500" role="alert">
                        {errors.root.message}
                    </p>
                )}
                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="ghost" onClick={cerrar}>
                        Cancelar
                    </Button>
                    <Button type="submit" isLoading={isSubmitting}>
                        Guardar
                    </Button>
                </div>
            </form>
        </dialog>
    );
};

export default CorregirCorreoDialog;
