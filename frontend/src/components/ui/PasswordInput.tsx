import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// El tipo lo pone el campo: password mientras la contraseña está oculta, y text mientras se ve.
interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
    error?: string;
}

// Un campo de contraseña, como Input, con un ojo para ver lo que se escribe y comprobar que es la contraseña correcta.
// El ojo es un botón: type="button", para que no envíe el formulario, y aria-pressed, para que el lector de pantalla
// diga si está activado. Su nombre no cambia; cambia el dibujo, del ojo al ojo tachado.
const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
    ({ error, className = '', ...rest }, ref) => {
        const [visible, setVisible] = useState(false);

        return (
            <div className="w-full">
                {/* relative: el ojo se ubica dentro del campo, a la derecha. pr-11 le deja lugar al texto. */}
                <div className="relative">
                    <input
                        ref={ref}
                        type={visible ? 'text' : 'password'}
                        className={`input-field pr-11 ${error ? 'border-red-500' : ''} ${className}`}
                        {...rest}
                    />
                    <button
                        type="button"
                        onClick={() => setVisible((antes) => !antes)}
                        aria-label="Mostrar contraseña"
                        aria-pressed={visible}
                        className="absolute inset-y-0 right-0 flex items-center px-3 rounded-r-md text-gray-500
                            hover:text-gray-700"
                    >
                        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                </div>
                {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
            </div>
        );
    }
);
PasswordInput.displayName = 'PasswordInput';
export default PasswordInput;
