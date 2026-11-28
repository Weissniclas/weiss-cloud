import {
  CalendarDays, ChartColumn, Clapperboard, Handshake, LayoutDashboard, ListChecks, Megaphone, Settings, Users, Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ModuleSlug } from "@/lib/modules";

export const MODULE_ICONS: Record<ModuleSlug, LucideIcon> = {
  cockpit: LayoutDashboard,
  kunden: Users,
  sales: Handshake,
  content: CalendarDays,
  video: Clapperboard,
  ads: Megaphone,
  finanzen: Wallet,
  reports: ChartColumn,
  aufgaben: ListChecks,
  einstellungen: Settings,
};
