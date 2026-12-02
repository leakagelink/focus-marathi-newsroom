export type Role = "public" | "journalist" | "editor" | "admin";
export type Division = "कोकण" | "पुणे" | "नाशिक" | "छत्रपती संभाजीनगर" | "अमरावती" | "नागपूर";
export type Category = string;
export type NewsStatus = "pending" | "approved" | "rejected" | "revision" | "broadcasted";
export type Importance = "normal" | "trending" | "breaking";
export type ClipType = "location" | "anchor" | "byte1" | "byte2";

export interface District { id: string; name: string; nameEn: string; division: Division; seats: number }
export interface Constituency { id: string; code: string; name: string; districtId: string; hasRep: boolean }
export interface Journalist {
  id: string; name: string; role: string; districtId: string; constituencyId: string; code: string;
  phone: string; email: string; rating: number; submitted: number; approved: number;
  status: "verified" | "pending" | "inactive"; avatar: string;
}
export interface NewsArticle {
  id: string; headline: string; script: string; category: Category; districtId: string; constituency: string;
  reporterId: string; createdAt: string; status: NewsStatus; importance: Importance; image: string; thumbPath?: string | undefined;
  clips: Record<ClipType, boolean>; clipUrls?: Partial<Record<ClipType, string>>; clipPaths?: Partial<Record<ClipType, string>>; urgent: boolean; feedback?: string | undefined; aiVoice: boolean; views: number;
}
export interface BreakingNews { id: string; text: string; region: string; minutes: number; createdAt: string }
export interface Advertisement {
  id: string; advertiser: string; contact: string; type: string; target: string; start: string; end: string;
  impressions: number; clicks: number; budget: number; paid: boolean; active: boolean; url: string;
  text?: string; image?: string; placement?: string; size?: string;
}
export interface Payment { id: string; journalistId: string; month: string; base: number; stories: number; exclusives: number; status: "paid" | "processing" }

export type ShortStatus = 'pending' | 'approved' | 'rejected';
export interface ShortVideo {
  id: string; creatorId: string; title: string; caption: string;
  videoPath: string; videoUrl: string; status: ShortStatus; views: number; createdAt: string;
}
