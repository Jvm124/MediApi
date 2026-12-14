import { useFormContext } from 'react-hook-form';
import Input from '@/components/ui/Input';
import type { DireccionFormData } from '@/schemas/direccionSchema';

interface CamposDireccionProps {
    // Para los formularios que se abren con datos, como los perfiles: el nombre de cada campo va arriba, a la vista.
    // El placeholder solo se ve con el campo vacío, y sin él no se sabría cuál «Lima» es la ciudad y cuál el
    // departamento. En los que se abren vacíos (el registro y las altas) basta el placeholder.
    conEtiquetas?: boolean;
}

// Los siete campos de la dirección, con las mismas etiquetas en los cinco formularios que la piden (las de Perú:
// distrito y departamento). Antes cada página tenía su copia, y unas decían «Barrio» y «Estado / Región».
//
// No recibe register ni los errores: los toma del formulario que lo contiene, que lo envuelve en un FormProvider de
// react-hook-form. Devuelve los campos sueltos, sin un div alrededor, para que cada uno ocupe su lugar en la grilla
// o la columna del formulario.
const CamposDireccion = ({ conEtiquetas = false }: CamposDireccionProps) => {
    const {
        register,
        formState: { errors },
    } = useFormContext<{ direccion: DireccionFormData }>();
    const error = errors.direccion;

    // El nombre del campo: arriba, como etiqueta, o adentro, como placeholder.
    const nombre = (texto: string) => (conEtiquetas ? { label: texto } : { placeholder: texto });

    return (
        <>
            <Input {...nombre('Calle / Av.')} {...register('direccion.calle')} error={error?.calle?.message} />
            <Input
                {...nombre('Número (opcional)')}
                {...register('direccion.numero')}
                error={error?.numero?.message}
            />
            <Input
                {...nombre('Complemento (opcional)')}
                {...register('direccion.complemento')}
                error={error?.complemento?.message}
            />
            <Input
                {...nombre('Barrio / Distrito')}
                {...register('direccion.barrio')}
                error={error?.barrio?.message}
            />
            <Input {...nombre('Ciudad')} {...register('direccion.ciudad')} error={error?.ciudad?.message} />
            {/* inputMode="numeric": en el celular sale el teclado de números. */}
            <Input
                {...nombre('Código postal')}
                maxLength={5}
                inputMode="numeric"
                {...register('direccion.codigo_postal')}
                error={error?.codigo_postal?.message}
            />
            <Input {...nombre('Departamento')} {...register('direccion.estado')} error={error?.estado?.message} />
        </>
    );
};

export default CamposDireccion;
