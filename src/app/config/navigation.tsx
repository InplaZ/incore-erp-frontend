import { Home, PanelsTopLeft, BriefcaseBusiness, Package, Users, PhoneCallIcon, ShoppingCart, Workflow, Factory, CalculatorIcon, HandCoins, ClipboardList, Tags, CalendarRange, ListOrdered, CirclePlay, BadgeCheck, Blend, ArrowRightLeft, MonitorPlay, NotebookPen, PackageCheck, MessageSquareWarning } from "lucide-react";

import type { SidebarItem } from "../../components/navigation";

/**
 * Elemento de navegación específico de la aplicación.
 *
 * Extiende el contrato genérico del Sidebar con la información
 * necesaria para integrar React Router.
 */
export interface NavigationItem extends SidebarItem {
  /**
   * Ruta a la que debe navegar el elemento.
   */
  href: string;

  /**
   * Icono de Lucide utilizado por la aplicación.
   */
  icon?: React.ReactNode;
  requiredRoles?: string[];
}

/**
 * Configuración de navegación de la aplicación.
 *
 * Este archivo sí puede depender de:
 *
 * - React Router
 * - Lucide
 * - permisos
 * - rutas específicas
 * - features de la aplicación
 *
 * El Sidebar genérico no conoce ninguna de estas decisiones.
 *
 * Los elementos del mismo `group` van seguidos: el Sidebar los muestra bajo un título.
 */
export const navigationItems: NavigationItem[] = [
  {
    id: "home",
    label: "Inicio",
    href: "/",
    icon: <Home className="size-5" />,
  },
  {
    id: "clientes",
    group: "Comercial",
    label: "Clientes",
    href: "/clientes",
    icon: <Users className="size-5" />,
  },
  {
    id: "agenda",
    group: "Comercial",
    label: "Mi agenda",
    href: "/agenda",
    icon: <PhoneCallIcon className="size-5" />,
  },
  {
    id: "comercial",
    group: "Comercial",
    label: "Ofertas comerciales",
    href: "/requerimientoListPage",
    icon: <BriefcaseBusiness className="size-5" />,
  },
  {
    id: "pedido",
    group: "Comercial",
    label: "Pedidos comerciales",
    href: "/pedido",
    icon: <ShoppingCart className="size-5" />,
  },
  {
    id: "reclamos",
    group: "Comercial",
    label: "Reclamos",
    href: "/reclamos",
    icon: <MessageSquareWarning className="size-5" />,
  },
  {
    id: "productos",
    group: "Comercial",
    label: "Productos",
    href: "/productos",
    icon: <Package className="size-5" />,
  },
  {
    id: "cotizador",
    group: "Comercial",
    label: "Cotizador",
    href: "/cotizador",
    icon: <HandCoins className="size-5" />,
  },
  {
    id: "simulador",
    group: "Comercial",
    label: "Simulador",
    href: "/simulador",
    icon: <CalculatorIcon className="size-5" />,
  },
  {
    id: "pedidos-ids",
    group: "Producción",
    label: "Seguimiento",
    href: "/produccion/pedidos-ids",
    icon: <Tags className="size-5" />,
  },
  {
    id: "programacion",
    group: "Producción",
    label: "Plan semanal",
    href: "/produccion/programacion",
    icon: <CalendarRange className="size-5" />,
  },
  {
    id: "cola-produccion",
    group: "Producción",
    label: "Trabajos del día",
    href: "/produccion/cola",
    icon: <ListOrdered className="size-5" />,
  },
  {
    id: "panel-aeropuerto",
    group: "Producción",
    label: "Pantalla de planta",
    href: "/produccion/panel",
    icon: <MonitorPlay className="size-5" />,
  },
  {
    id: "materiales",
    group: "Producción",
    label: "Materiales y mezclas",
    href: "/produccion/materiales",
    icon: <Blend className="size-5" />,
  },
  {
    id: "liberacion",
    group: "Producción",
    label: "Homologación",
    href: "/produccion/liberacion",
    icon: <BadgeCheck className="size-5" />,
    requiredRoles: ["Almacenes"],
  },
  {
    id: "ejecucion",
    group: "Producción",
    label: "Ejecución",
    href: "/produccion/ejecucion",
    icon: <CirclePlay className="size-5" />,
  },
  {
    id: "registro",
    group: "Producción",
    label: "Anotar producción",
    href: "/produccion/registro",
    icon: <NotebookPen className="size-5" />,
  },
  {
    id: "wip",
    group: "Producción",
    label: "WIP",
    href: "/produccion/wip",
    icon: <ArrowRightLeft className="size-5" />,
  },
  {
    id: "nepa",
    group: "Producción",
    label: "NEPA",
    href: "/produccion/nepa",
    icon: <PackageCheck className="size-5" />,
  },
  {
    id: "revision-tecnica",
    group: "Producción",
    label: "Revisión técnica",
    href: "/produccion/revisiones-tecnicas",
    icon: <Factory className="size-5" />,
  },
  {
    id: "ordenes-trabajo",
    group: "Producción",
    label: "Órdenes de trabajo",
    href: "/produccion/ordenes-trabajo",
    icon: <ClipboardList className="size-5" />,
    requiredRoles: ["Jefe de Producción"],
  },
  {
    id: "maquinas",
    group: "Producción",
    label: "Máquinas y límites",
    href: "/maquinas",
    icon: <Workflow className="size-5" />,
  },
  {
    id: "admin",
    group: "Administración",
    label: "Usuario", //Como se ve en el navar
    href: "/admin", //usuarios 
    icon: <PanelsTopLeft className="size-5" />,
  },
];
