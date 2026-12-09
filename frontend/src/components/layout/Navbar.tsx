import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { panelDe } from '@/utils/roles';

const Navbar = () => {
    const { user, loading } = useAuth();

    const linkClass = ({ isActive }: { isActive: boolean }) =>
        `text-gray-700 hover:text-primary transition ${isActive ? 'text-primary font-semibold' : ''}`;

    return (
        <header className="bg-white shadow-xs sticky top-0 z-40">
            <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                <Link to="/" className="flex items-center gap-2">
                    <img src="/assets/logo.png" alt="MediApi" className="h-10" />
                    <div className="leading-tight">
                        <p className="text-secondary font-bold text-lg">MediApi</p>
                        <p className="text-xs text-gray-500">Citas médicas</p>
                    </div>
                </Link>

                {/* Con la ruta delante (/#about y no #about), estos enlaces también funcionan fuera de la portada:
                    llevan a ella, y LandingPage baja hasta la sección. */}
                <ul className="hidden md:flex items-center gap-8">
                    <li><NavLink to="/" end className={linkClass}>Inicio</NavLink></li>
                    <li><Link to="/#about" className="text-gray-700 hover:text-primary">Sobre nosotros</Link></li>
                    <li><Link to="/#news" className="text-gray-700 hover:text-primary">Noticias</Link></li>
                </ul>

                {loading ? (
                    // Mientras se revisa el token guardado, no se sabe qué botón va: se guarda su lugar, sin mostrarlo.
                    <span className="btn-primary invisible" aria-hidden="true">Ingresar</span>
                ) : user ? (
                    <Link to={panelDe(user.rol)} className="btn-primary">Mi panel</Link>
                ) : (
                    <Link to="/login" className="btn-primary">Ingresar</Link>
                )}
            </nav>
        </header>
    );
};

export default Navbar;
