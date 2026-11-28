import { PageHeader } from "@/components/ui";
import { SettingsTabs } from "./tabs";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-4xl">
      <PageHeader title="Einstellungen" />
      <SettingsTabs />
      {children}
    </div>
  );
}
