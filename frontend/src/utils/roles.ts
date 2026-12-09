import type { Rol } from '@/types/usuario.types';

// A qué panel va cada rol. Record<Rol, string> obliga a dar una ruta a cada rol: si mañana se agrega uno en
// usuario.types.ts y falta aquí, el build falla (BUG-04).
export const RUTA_POR_ROL: Record<Rol, string> = {
    PACIENTE: '/paciente',
    MEDICO: '/medico',
    ADMINISTRADOR: '/admin',
    RECEPCIONISTA: '/recepcion',
};

// El nombre de cada rol, para mostrarlo en pantalla.
export const ROL_TEXTO: Record<Rol, string> = {
    PACIENTE: 'Paciente',
    MEDICO: 'Médico',
    ADMINISTRADOR: 'Administrador',
    RECEPCIONISTA: 'Recepcionista',
};

// El panel de quien entró. Si el backend manda un rol que este frontend todavía no conoce, la página 403, que al
// menos avisa.
export const panelDe = (rol: Rol): string => RUTA_POR_ROL[rol] ?? '/no-autorizado';
