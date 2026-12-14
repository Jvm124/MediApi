import { forwardRef, useId, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
}

// Un campo de texto, con su nombre arriba (label) y su aviso de error abajo, si los tiene. useId le da a cada campo
// un id único en la página. Con él, la etiqueta queda unida a su campo (htmlFor): al tocarla se enfoca el campo, y el
// lector de pantalla la lee como su nombre. El aviso queda unido igual (aria-describedby), y aria-invalid dice que
// el campo tiene un error. Si el campo ya trae su id, se usa ese.
const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, className = '', id, ...rest }, ref) => {
        const idPropio = useId();
        const idDelCampo = id ?? idPropio;
        const idDelAviso = `${idDelCampo}-aviso`;

        return (
            <div className="w-full">
                {label && (
                    <label htmlFor={idDelCampo} className="block text-sm font-medium text-gray-700 mb-1">
                        {label}
                    </label>
                )}
                <input
                    ref={ref}
                    id={idDelCampo}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? idDelAviso : undefined}
                    className={`input-field ${error ? 'border-red-500' : ''} ${className}`}
                    {...rest}
                />
                {error && (
                    <p id={idDelAviso} className="text-red-500 text-xs mt-1">
                        {error}
                    </p>
                )}
            </div>
        );
    }
);
Input.displayName = 'Input';
export default Input;
