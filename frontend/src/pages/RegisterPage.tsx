import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import PublicLayout from '@/components/layout/PublicLayout';
import Input from '@/components/ui/Input';
import PasswordInput from '@/components/ui/PasswordInput';
import CamposDireccion from '@/components/ui/CamposDireccion';
import Button from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { registerSchema, type RegisterFormData } from '@/schemas/registerSchema';
import { PRIMER_DIA_DE_NACIMIENTO } from '@/schemas/datosPersonalesSchema';
import { hoy } from '@/utils/dias';
import { getErrorMessage } from '@/utils/getErrorMessage';

const RegisterPage = () => {
    const { register: registerUser } = useAuth();
    const [serverError, setServerError] = useState('');

    // El formulario entero va al FormProvider de la dirección: CamposDireccion toma de ahí register y los errores.
    const formulario = useForm<RegisterFormData>({ resolver: zodResolver(registerSchema) });
    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = formulario;

    const onSubmit = async (data: RegisterFormData) => {
        setServerError('');
        try {
            const { confirmPassword, acceptTerms, ...payload } = data;
            // registerUser también inicia sesión, y con la sesión abierta SoloSinSesion (ver AppRoutes) lleva al
            // panel del paciente: no hace falta navegar aquí.
            await registerUser(payload);
        } catch (err) {
            setServerError(getErrorMessage(err, 'No se pudo crear la cuenta'));
        }
    };

    return (
        <PublicLayout showFooter={false}>
            <div className="bg-primary min-h-[calc(100vh-64px)] flex items-center justify-center px-4 py-12">
                <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-2xl">
                    <h2 className="text-center text-2xl font-bold mb-1">Crea tu cuenta</h2>
                    <p className="text-center text-gray-500 text-sm mb-1">
                        Ingresa tus datos para empezar a reservar citas
                    </p>
                    {/* Quien ya tiene ficha porque lo registraron en recepción no se registra otra vez: activa su
                        cuenta (BUG-11). Va arriba, para verlo antes de llenar el formulario. */}
                    <p className="text-center text-sm mb-6 text-balance">
                        <Link to="/activar-cuenta" className="text-primary hover:underline">
                            ¿Te registraron en recepción? Activa tu cuenta
                        </Link>
                    </p>

                    <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-2 gap-4" noValidate>
                        <Input placeholder="Nombre completo" {...register('nombreCompleto')} error={errors.nombreCompleto?.message} />
                        <Input placeholder="DNI" maxLength={8} {...register('dni')} error={errors.dni?.message} />
                        {/* El calendario no muestra un placeholder, así que este campo lleva su nombre arriba. Va en
                            su propia fila, con el ancho de una columna. */}
                        <div className="md:col-span-2 md:w-1/2 md:pr-2">
                            <Input
                                type="date"
                                label="Fecha de nacimiento"
                                min={PRIMER_DIA_DE_NACIMIENTO}
                                max={hoy()}
                                {...register('fechaNacimiento')}
                                error={errors.fechaNacimiento?.message}
                            />
                        </div>
                        <Input placeholder="Teléfono" maxLength={9} {...register('telefono')} error={errors.telefono?.message} />
                        <Input type="email" placeholder="Correo electrónico" {...register('email')} error={errors.email?.message} />
                        <PasswordInput
                            placeholder="Contraseña"
                            autoComplete="new-password"
                            {...register('password')}
                            error={errors.password?.message}
                        />
                        <PasswordInput
                            placeholder="Repetir contraseña"
                            autoComplete="new-password"
                            {...register('confirmPassword')}
                            error={errors.confirmPassword?.message}
                        />
                        <div className="md:col-span-2 border-t pt-4 mt-2">
                            <p className="font-semibold text-sm mb-2">Dirección</p>
                        </div>
                        <FormProvider {...formulario}>
                            <CamposDireccion />
                        </FormProvider>
                        <div className="md:col-span-2 flex items-start gap-2 text-sm mt-2">
                            <input type="checkbox" id="terms" {...register('acceptTerms')} className="mt-1" />
                            <label htmlFor="terms">
                                He leído y acepto los{' '}
                                {/* Se abren en otra pestaña, para no perder lo que ya se escribió en el formulario. */}
                                <Link to="/terms" target="_blank" className="text-primary underline">
                                    Términos y Condiciones
                                </Link> de MediApi
                            </label>
                        </div>
                        {errors.acceptTerms && (
                            <p className="md:col-span-2 text-red-500 text-xs">{errors.acceptTerms.message}</p>
                        )}

                        {serverError && (
                            <p className="md:col-span-2 text-red-500 text-sm text-center" role="alert">{serverError}</p>
                        )}

                        <div className="md:col-span-2 flex flex-col gap-2 mt-4">
                            <Button type="submit" isLoading={isSubmitting}>Registrarme</Button>
                            <Link to="/login" className="text-center text-gray-500 hover:underline text-sm">
                                Cancelar
                            </Link>
                        </div>
                    </form>
                </div>
            </div>
        </PublicLayout>
    );
};

export default RegisterPage;