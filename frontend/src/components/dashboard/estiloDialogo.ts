// El estilo de las ventanas <dialog> del panel, como la del código web. En un teléfono deja 1 rem a cada lado, y en
// pantallas grandes mide como mucho 28 rem. El navegador la centra. backdrop: pinta el fondo oscuro que tapa la
// página detrás.
export const ESTILO_DIALOGO = [
    'w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-gray-900 shadow-xl',
    'backdrop:bg-black/40',
].join(' ');
