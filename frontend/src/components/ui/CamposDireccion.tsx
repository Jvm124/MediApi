import { useFormContext } from 'react-hook-form';
import Input from '@/components/ui/Input';
import type { DireccionFormData } from '@/schemas/direccionSchema';

// Los siete campos de la dirección, con las mismas etiquetas en los cuatro formularios que la piden (las de Perú:
// distrito y departamento). Antes cada página tenía su copia, y unas decían «Barrio» y «Estado / Región».
//
// No recibe register ni los errores: los toma del formulario que lo contiene, que lo envuelve en un FormProvider de
// react-hook-form. Devuelve los campos sueltos, sin un div alrededor, para que cada uno ocupe su lugar en la grilla
// o la columna del formulario.
const CamposDireccion = () => {
    const {
        register,
        formState: { errors },
    } = useFormContext<{ direccion: DireccionFormData }>();
    const error = errors.direccion;

    return (
        <>
            <Input placeholder="Calle / Av." {...register('direccion.calle')} error={error?.calle?.message} />
            <Input
                placeholder="Número (opcional)"
                {...register('direccion.numero')}
                error={error?.numero?.message}
            />
            <Input
                placeholder="Complemento (opcional)"
                {...register('direccion.complemento')}
                error={error?.complemento?.message}
            />
            <Input placeholder="Barrio / Distrito" {...register('direccion.barrio')} error={error?.barrio?.message} />
            <Input placeholder="Ciudad" {...register('direccion.ciudad')} error={error?.ciudad?.message} />
            {/* inputMode="numeric": en el celular sale el teclado de números. */}
            <Input
                placeholder="Código postal"
                maxLength={5}
                inputMode="numeric"
                {...register('direccion.codigo_postal')}
                error={error?.codigo_postal?.message}
            />
            <Input placeholder="Departamento" {...register('direccion.estado')} error={error?.estado?.message} />
        </>
    );
};

export default CamposDireccion;
