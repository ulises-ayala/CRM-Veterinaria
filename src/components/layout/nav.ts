export const NAV_ITEMS = [
  { href: "/panel", label: "Inicio", icon: "home", exact: true },
  { href: "/panel/duenos", label: "Dueños", icon: "users" },
  { href: "/panel/mascotas", label: "Mascotas", icon: "paw" },
  { href: "/panel/agenda", label: "Agenda", icon: "calendar" },
  { href: "/panel/sala", label: "Sala de espera", icon: "door" },
  { href: "/panel/internacion", label: "Internación", icon: "bed" },
  { href: "/panel/recordatorios", label: "Recordatorios", icon: "bell" },
  { href: "/panel/ventas", label: "Ventas", icon: "cart" },
  { href: "/panel/inventario", label: "Inventario", icon: "boxes", inventoryOnly: true },
  { href: "/panel/caja", label: "Caja", icon: "wallet", also: ["/panel/cobros"] },
  { href: "/panel/estadisticas", label: "Estadísticas", icon: "chart", reportsOnly: true },
  { href: "/panel/configuracion", label: "Configuración", icon: "settings", adminOnly: true },
] as const;
