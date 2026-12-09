import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import Spinner from '@/components/ui/Spinner';
import { panelDe } from '@/utils/roles';

// Lo contrario de ProtectedRoute: las páginas para entrar o registrarse son para quien todavía no tiene sesión, y
// quien ya entró va a su panel. Por eso también es lo que lleva al panel después de iniciar sesión o de
// registrarse: en cuanto AuthProvider guarda el usuario, esta página se vuelve a dibujar y lo redirige.
const SoloSinSesion = () => {
    const { user, loading } = useAuth();

    // 1. Mientras averiguamos si el token guardado sigue valiendo, spinner.
    if (loading) return <Spinner fullScreen />;

    // 2. Con sesión, a su panel. replace: el login no queda en el historial, así que «Atrás» no vuelve a él.
    if (user) return <Navigate to={panelDe(user.rol)} replace />;

    // 3. Sin sesión, la página que se pidió.
    return <Outlet />;
};

export default SoloSinSesion;
