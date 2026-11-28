import Link from "next/link";
import { Film } from "lucide-react";
import { Card } from "@/components/ui";
import { VideoUploader } from "./video-uploader";

export function VideoInboxCard({ orgId, clientId, stats }: { orgId: string; clientId: string; stats: { review: number; planned: number } }) {
  return (
    <Card
      icon={Film}
      accent="pink"
      title="Video-Eingang"
      actions={<Link href={`/content?kunde=${clientId}`} className="text-xs font-medium text-brand-600 hover:text-brand-700">{stats.review} zur Freigabe · {stats.planned} geplant →</Link>}
    >
      <VideoUploader orgId={orgId} clientId={clientId} />
    </Card>
  );
}
