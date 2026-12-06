import type { Accent } from "./accents";

export type ModuleAccess = "team" | "staff" | "admin";

export const MODULES = [
  { slug: "cockpit", accent: "brand", label: "Cockpit", description: "MRR, offene Posten, Pipeline, Content- und Ads-Status auf einen Blick.", phase: 3, access: "team" },
  { slug: "kunden", accent: "cyan", label: "Kunden", description: "Kundenakte mit Vertrag, Brand Kit, Ansprechpartnern und Timeline.", phase: 1, access: "team" },
  { slug: "sales", accent: "pink", label: "Sales", description: "Leads, Kanban-Pipeline, Follow-ups und Angebote.", phase: 1, access: "staff" },
  { slug: "content", accent: "orange", label: "Planer", description: "Redaktionskalender, Post-Editor, Freigaben und Auto-Publishing.", phase: 2, access: "team" },
  { slug: "video", accent: "pink", label: "Video-Studio", description: "Videos schneiden, Texte drauf, in allen Formaten exportieren und einplanen.", phase: 4, access: "team" },
  { slug: "ads", accent: "lime", label: "Ads", description: "Alle Werbekonten, Budget-Pacing und Alarme.", phase: 5, access: "staff" },
  { slug: "finanzen", accent: "lime", label: "Finanzen", description: "MRR, Umsatz pro Kunde, Rechnungen und Deckungsbeiträge.", phase: 3, access: "staff" },
  { slug: "reports", accent: "cyan", label: "Reports", description: "Kennzahlen und automatische Monatsreports pro Kunde.", phase: 5, access: "team" },
  { slug: "aufgaben", accent: "yellow", label: "Aufgaben", description: "Aufgaben, Zuständigkeiten und Benachrichtigungen.", phase: 6, access: "team" },
  { slug: "einstellungen", accent: "zinc", label: "Einstellungen", description: "Team, Rollen, Integrationen und Pakete.", phase: 0, access: "team" },
] as const satisfies readonly { slug: string; accent: Accent; label: string; description: string; phase: number; access: ModuleAccess }[];

export type ModuleSlug = (typeof MODULES)[number]["slug"];
