export type Platform = "instagram" | "facebook" | "tiktok" | "linkedin" | "youtube";

export type PostFormat = "feed" | "carousel" | "reel" | "story" | "short" | "video";

export interface ConnectedAccount {
  id: string; // social_accounts.id
  platform: Platform;
  externalAccountId: string;
  displayName?: string;
  accessToken: string; // decrypted from Vault, server-side only
  refreshToken?: string;
  tokenExpiresAt?: string;
  scopes?: string[];
}

export interface MediaItem {
  url: string;
  type: "image" | "video";
  width: number;
  height: number;
  durationSec?: number;
}

export interface PublishRequest {
  idempotencyKey: string; // = post_targets.id
  account: ConnectedAccount;
  format: PostFormat;
  caption: string;
  media: MediaItem[];
  options?: Record<string, unknown>; // platform-specific (e.g. TikTok privacy level)
}

export interface PublishResult {
  externalId: string;
  permalink?: string;
  publishedAt: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: { field: string; message: string }[];
}

export interface DateRange {
  from: string; // ISO date
  to: string;
}

export interface PostMetrics {
  reach?: number;
  impressions?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  views?: number;
  watchTimeSec?: number;
}

export interface AccountMetrics {
  followers?: number;
  followerDelta?: number;
  reach?: number;
  engagementRate?: number;
}

export interface SocialAdapter {
  platform: Platform;

  getAuthUrl(state: string): string;
  handleCallback(code: string): Promise<ConnectedAccount>;
  refreshToken(account: ConnectedAccount): Promise<ConnectedAccount>;

  validate(req: PublishRequest): ValidationResult;
  publish(req: PublishRequest): Promise<PublishResult>;
  getRemainingQuota?(account: ConnectedAccount): Promise<number>;

  getPostMetrics(account: ConnectedAccount, externalId: string): Promise<PostMetrics>;
  getAccountMetrics(account: ConnectedAccount, range: DateRange): Promise<AccountMetrics>;
}
