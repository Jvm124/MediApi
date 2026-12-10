// Un dato de la ficha que se ve, pero no se cambia desde ahí, como el nombre o el DNI en «Mi perfil». Va dentro de
// una lista de definiciones (<dl>): el título es el término (dt) y el valor, su definición (dd).
const Dato = ({ titulo, valor }: { titulo: string; valor: string }) => (
    <div>
        <dt className="text-xs font-semibold text-gray-500">{titulo}</dt>
        <dd className="mt-1 text-sm text-gray-900 break-words">{valor}</dd>
    </div>
);

export default Dato;
