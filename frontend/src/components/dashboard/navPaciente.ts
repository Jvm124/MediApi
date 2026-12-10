import { CalendarDays, CalendarPlus, UserCog } from 'lucide-react';
import type { NavItem } from '@/components/dashboard/DashboardLayout';

// El menú del paciente, el mismo en sus tres páginas. Antes cada página tenía su copia; con «Mi perfil» habrían sido
// tres. El ícono de «Mi perfil» es el del perfil del médico.
export const NAV_PACIENTE: NavItem[] = [
    { label: 'Mis citas', to: '/paciente', icon: CalendarDays },
    { label: 'Reservar cita', to: '/reservar', icon: CalendarPlus },
    { label: 'Mi perfil', to: '/paciente/perfil', icon: UserCog },
];
