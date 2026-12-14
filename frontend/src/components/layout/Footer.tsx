// MediApi es un proyecto de práctica (docs/adr/0024): el pie lo dice, y no muestra una dirección ni un Libro de
// Reclamaciones, que serían de una clínica real.
const Footer = () => {
    return (
        <footer className="bg-primary text-white">
            <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                    <div className="bg-white inline-block px-4 py-3 rounded-md mb-4">
                        <p className="text-secondary font-bold text-lg">MediApi</p>
                        <p className="text-xs text-gray-500">Citas médicas</p>
                    </div>
                    <p>Siempre contigo</p>
                </div>

                <div>
                    <h3 className="font-bold text-lg mb-3">Sobre este sitio</h3>
                    <p>MediApi es un proyecto de práctica: no es una clínica real.</p>
                </div>
            </div>
            <div className="bg-primary-dark text-center py-3 text-sm">
                © {new Date().getFullYear()} MediApi. Todos los derechos reservados.
            </div>
        </footer>
    );
};

export default Footer;