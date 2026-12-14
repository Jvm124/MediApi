import { CalendarX, Stethoscope, Users } from 'lucide-react';
import type { NavItem } from '@/components/dashboard/DashboardLayout';

// El menú del administrador, el mismo en sus tres páginas, como NAV_PACIENTE. Antes cada página tenía su copia; con
// «Cancelaciones», los pedidos de los médicos que responde el administrador (docs/adr/0021), habrían sido tres.
export const NAV_ADMIN: NavItem[] = [
    { label: 'Usuarios', to: '/admin', icon: Users },
    { label: 'Médicos', to: '/admin/medicos', icon: Stethoscope },
    { label: 'Cancelaciones', to: '/admin/cancelaciones', icon: CalendarX },
];
