import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { RUTA_POR_ROL } from '@/utils/roles';

const UnauthorizedPage = () => {
    const { user } = useAuth();

    // Aquí se llega con la sesión abierta, desde una página de otro rol: lo útil es volver al panel propio, no al
    // login. Sin sesión, o con un rol que este frontend no conoce, a la portada.
    const panel = user ? RUTA_POR_ROL[user.rol] : undefined;

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-white px-4 text-center">
            <h1 className="text-6xl font-bold text-primary mb-2">403</h1>
            <p className="text-lg text-gray-700 mb-6">
                No tienes permiso para acceder a esta página.
            </p>
            <Link
                to={panel ?? '/'}
                className="bg-primary text-white px-6 py-2 rounded-full hover:opacity-90 transition"
            >
                {panel ? 'Volver a mi panel' : 'Volver al inicio'}
            </Link>
        </div>
    );
};

export default UnauthorizedPage;
