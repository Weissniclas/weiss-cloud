export const MODULES = [
  { slug: "cockpit", label: "Cockpit", description: "MRR, offene Posten, Pipeline, Content- und Ads-Status auf einen Blick.", phase: 3 },
  { slug: "kunden", label: "Kunden", description: "Kundenakte mit Vertrag, Brand Kit, Ansprechpartnern und Timeline.", phase: 1 },
  { slug: "sales", label: "Sales", description: "Leads, Kanban-Pipeline, Follow-ups und Angebote.", phase: 1 },
  { slug: "content", label: "Content", description: "Redaktionskalender, Post-Editor, Freigaben und Auto-Publishing.", phase: 2 },
  { slug: "video", label: "Video-Studio", description: "Automatischer Schnitt: Untertitel, Branding, alle Formate.", phase: 4 },
  { slug: "ads", label: "Ads", description: "Alle Werbekonten, Budget-Pacing und Alarme.", phase: 5 },
  { slug: "finanzen", label: "Finanzen", description: "MRR, Umsatz pro Kunde, Rechnungen und Deckungsbeiträge.", phase: 3 },
  { slug: "reports", label: "Reports", description: "Kennzahlen und automatische Monatsreports pro Kunde.", phase: 5 },
  { slug: "aufgaben", label: "Aufgaben", description: "Aufgaben, Zuständigkeiten und Benachrichtigungen.", phase: 6 },
  { slug: "einstellungen", label: "Einstellungen", description: "Team, Rollen, Integrationen und Pakete.", phase: 0 },
] as const;

export type ModuleSlug = (typeof MODULES)[number]["slug"];
