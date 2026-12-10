import type { Especialidad } from '@/types/medico.types';

// El nombre de cada especialidad, para mostrarlo en pantalla: el backend manda el enum (CARDIOLOGIA). Como
// ROL_TEXTO, Record<Especialidad, string> obliga a darle un nombre a cada una: si mañana se agrega una en
// medico.types.ts y falta aquí, el build falla.
export const ESPECIALIDAD_TEXTO: Record<Especialidad, string> = {
    CARDIOLOGIA: 'Cardiología',
    DERMATOLOGIA: 'Dermatología',
    GINECOLOGIA: 'Ginecología',
    ORTOPEDIA: 'Ortopedia',
};

// Todas las especialidades, en orden alfabético, para el select del alta de médicos y para validarlo. Salen de
// ESPECIALIDAD_TEXTO, así que no puede faltar ninguna.
export const ESPECIALIDADES = Object.keys(ESPECIALIDAD_TEXTO) as Especialidad[];
