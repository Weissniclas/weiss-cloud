export type ModuleAccess = "team" | "staff" | "admin";

export const MODULES = [
  { slug: "cockpit", label: "Cockpit", description: "MRR, offene Posten, Pipeline, Content- und Ads-Status auf einen Blick.", phase: 3, access: "team" },
  { slug: "kunden", label: "Kunden", description: "Kundenakte mit Vertrag, Brand Kit, Ansprechpartnern und Timeline.", phase: 1, access: "team" },
  { slug: "sales", label: "Sales", description: "Leads, Kanban-Pipeline, Follow-ups und Angebote.", phase: 1, access: "staff" },
  { slug: "content", label: "Content", description: "Redaktionskalender, Post-Editor, Freigaben und Auto-Publishing.", phase: 2, access: "team" },
  { slug: "video", label: "Video-Studio", description: "Automatischer Schnitt: Untertitel, Branding, alle Formate.", phase: 4, access: "team" },
  { slug: "ads", label: "Ads", description: "Alle Werbekonten, Budget-Pacing und Alarme.", phase: 5, access: "staff" },
  { slug: "finanzen", label: "Finanzen", description: "MRR, Umsatz pro Kunde, Rechnungen und Deckungsbeiträge.", phase: 3, access: "staff" },
  { slug: "reports", label: "Reports", description: "Kennzahlen und automatische Monatsreports pro Kunde.", phase: 5, access: "team" },
  { slug: "aufgaben", label: "Aufgaben", description: "Aufgaben, Zuständigkeiten und Benachrichtigungen.", phase: 6, access: "team" },
  { slug: "einstellungen", label: "Einstellungen", description: "Team, Rollen, Integrationen und Pakete.", phase: 0, access: "team" },
] as const satisfies readonly { slug: string; label: string; description: string; phase: number; access: ModuleAccess }[];

export type ModuleSlug = (typeof MODULES)[number]["slug"];
