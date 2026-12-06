import type { Timeline, VideoFormat } from "@/lib/video/timeline";

export type StudioAsset = {
  id: string;
  kind: "post" | "raw";
  name: string;
  storagePath: string;
  url: string;
  thumbUrl: string | null;
  duration: number | null;
  width: number | null;
  height: number | null;
  createdAt: string;
};

export type StudioEdit = {
  id: string;
  clientId: string;
  clientName: string;
  title: string;
  format: VideoFormat;
  timeline: Timeline;
  exportedAt: string | null;
  postId: string | null;
};

export type Selection = { type: "clip" | "text"; id: string } | null;
