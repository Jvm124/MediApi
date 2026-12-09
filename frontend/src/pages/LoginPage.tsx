import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import PublicLayout from '@/components/layout/PublicLayout';
import Input from '@/components/ui/Input';
import PasswordInput from '@/components/ui/PasswordInput';
import Button from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { loginSchema, type LoginFormData } from '@/schemas/loginSchema';
import { getErrorMessage } from '@/utils/getErrorMessage';

const LoginPage = () => {
    const { login } = useAuth();
    const [serverError, setServerError] = useState('');

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

    const onSubmit = async (data: LoginFormData) => {
        setServerError('');

        try {
            // No hace falta navegar: en cuanto login guarda el usuario, SoloSinSesion (ver AppRoutes) lo lleva al
            // panel de su rol, con la misma lista de rutas que la barra de arriba (utils/roles.ts).
            await login(data);
        } catch (err) {
            setServerError(getErrorMessage(err, 'Credenciales inválidas'));
        }
    };

    return (
        <PublicLayout showFooter={false}>
            <div className="bg-primary min-h-[calc(100vh-64px)] flex items-center justify-center px-4 py-12">
                <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
                    <div className="flex justify-center mb-4">
                        <div className="text-center">
                            <p className="text-secondary font-bold text-2xl">MediApi</p>
                            <p className="text-xs text-gray-500">Citas médicas</p>
                        </div>
                    </div>
                    <p className="text-center text-gray-500 mb-6">
                        Tu salud primero. Gestiona tus citas aquí.
                    </p>

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                        <Input
                            type="email"
                            placeholder="Correo"
                            autoComplete="email"
                            {...register('correo')}
                            error={errors.correo?.message}
                        />
                        <PasswordInput
                            placeholder="Contraseña"
                            autoComplete="current-password"
                            {...register('contrasenia')}
                            error={errors.contrasenia?.message}
                        />

                        {serverError && (
                            <p className="text-red-500 text-sm text-center" role="alert">
                                {serverError}
                            </p>
                        )}

                        <Button type="submit" className="w-full" isLoading={isSubmitting}>
                            Acceder
                        </Button>
                    </form>

                    <p className="text-center mt-4 text-sm">
                        <Link to="/register" className="text-primary hover:underline">
                            ¿Eres nuevo paciente? Regístrate aquí
                        </Link>
                    </p>
                    {/* Para quien ya tiene ficha porque lo registraron en recepción, pero no cuenta web (BUG-11). */}
                    <p className="text-center mt-2 text-sm text-balance">
                        <Link to="/activar-cuenta" className="text-primary hover:underline">
                            ¿Te registraron en recepción? Activa tu cuenta
                        </Link>
                    </p>
                </div>
            </div>
        </PublicLayout>
    );
};

export default LoginPage;
