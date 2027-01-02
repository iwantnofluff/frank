// How each format is drawn on the review screen (decided directly: a post
// looks as it will on its own platform). Social and performance formats,
// and messages, sit in a phone; web pages in a browser's window; the rest are
// the work alone in a thin border (it was an iPad until 30 Dec 2026). Formats not
// given their own look yet are drawn as an Instagram post, as every format
// was before.
export type PostPlatform =
  | "instagram"
  | "facebook"
  | "linkedin"
  | "youtube"
  | "youtube-feed"
  | "pinterest"
  | "whatsapp"
  | "sms"
  | "push"
  | "google-search"
  | "web-ad"
  // A web page, in a browser's window.
  | "browser"
  // Everything else (direct instruction, 30 Dec 2026): the work alone, no
  // template around it. An email's kept apart for its width.
  | "email"
  | "plain";

export interface PostTemplate {
  platform: PostPlatform;
  // Full screen, one frame at a time (a Story, a Short).
  story: boolean;
  // A paid placement: Sponsored or Promoted, with a call to action.
  ad: boolean;
  // The copy field that is the post's main text.
  textField: string;
  // Words only: no artwork to show.
  textOnly: boolean;
  // A phone; a desktop window for a web page (decided directly, 19 Dec
  // 2026: a fixed window the page scrolls in, as pages run long); or none,
  // the work alone (PlainFrame).
  device: "phone" | "desktop" | "plain";
}

type Def = Partial<Omit<PostTemplate, "platform">> & { platform: PostPlatform };

const TEMPLATES: Record<string, Def> = {
  ig_feed: { platform: "instagram" },
  ig_carousel: { platform: "instagram" },
  ig_reel: { platform: "instagram" },
  ig_story: { platform: "instagram", story: true },
  ig_story_static: { platform: "instagram", story: true },
  ig_story_video: { platform: "instagram", story: true },
  ig_series_static: { platform: "instagram", story: true },
  ig_series_mixed: { platform: "instagram", story: true },
  meta_feed: { platform: "instagram", ad: true, textField: "primary" },
  meta_carousel: { platform: "instagram", ad: true, textField: "primary" },
  meta_story: { platform: "instagram", ad: true, story: true, textField: "primary" },
  fb_feed: { platform: "facebook" },
  fb_carousel: { platform: "facebook" },
  fb_video_carousel: { platform: "facebook" },
  fb_reel: { platform: "facebook" },
  fb_story: { platform: "instagram", story: true },
  fb_story_static: { platform: "instagram", story: true },
  fb_story_video: { platform: "instagram", story: true },
  fb_series_static: { platform: "instagram", story: true },
  fb_series_mixed: { platform: "instagram", story: true },
  wa_status: { platform: "instagram", story: true },
  li_image: { platform: "linkedin" },
  li_doc: { platform: "linkedin" },
  li_video: { platform: "linkedin" },
  li_text: { platform: "linkedin", textOnly: true },
  li_sponsored: { platform: "linkedin", ad: true, textField: "primary" },
  yt_video: { platform: "youtube", textField: "title" },
  yt_thumb: { platform: "youtube-feed", textField: "title" },
  yt_short: { platform: "youtube", story: true, textField: "title" },
  pin: { platform: "pinterest", textField: "title" },
  pin_abstract_static: { platform: "pinterest", textField: "title" },
  pin_model_static: { platform: "pinterest", textField: "title" },
  pin_product_static: { platform: "pinterest", textField: "title" },
  pin_model_video: { platform: "pinterest", textField: "title" },
  pin_product_video: { platform: "pinterest", textField: "title" },
  pin_mix_video: { platform: "pinterest", textField: "title" },
  pin_mix_static: { platform: "pinterest", textField: "title" },
  wa_broadcast: { platform: "whatsapp", textField: "body" },
  sms: { platform: "sms", textField: "body", textOnly: true },
  push: { platform: "push", textField: "title", textOnly: true },
  g_rsa: { platform: "google-search", ad: true, textField: "headline", textOnly: true },
  // Google's (12 Dec 2026): images and banners on a web page; a
  // landscape video before a YouTube video, a vertical one as a Short.
  g_static_square: { platform: "web-ad", ad: true, textField: "headline" },
  g_static_landscape: { platform: "web-ad", ad: true, textField: "headline" },
  g_static_portrait: { platform: "web-ad", ad: true, textField: "headline" },
  g_video_landscape: { platform: "youtube", ad: true, textField: "headline" },
  g_video_square: { platform: "web-ad", ad: true, textField: "headline" },
  g_video_vertical: { platform: "youtube", ad: true, story: true, textField: "headline" },
  g_medium_rectangle: { platform: "web-ad", ad: true },
  g_large_rectangle: { platform: "web-ad", ad: true },
  g_leaderboard: { platform: "web-ad", ad: true },
  g_large_leaderboard: { platform: "web-ad", ad: true },
  g_wide_skyscraper: { platform: "web-ad", ad: true },
  g_half_page: { platform: "web-ad", ad: true },
  g_mobile_banner: { platform: "web-ad", ad: true },
  apl_module: { platform: "plain", textField: "headline", device: "plain" },
  apl_premium: { platform: "plain", textField: "headline", device: "plain" },
  amz_main: { platform: "plain", textField: "title", device: "plain" },
  amz_info: { platform: "plain", textField: "title", device: "plain" },
  amz_gallery: { platform: "plain", textField: "title", device: "plain" },
  amz_sb: { platform: "plain", ad: true, textField: "headline", device: "plain" },
  amz_store: { platform: "plain", textField: "headline", device: "plain" },
  em_full: { platform: "email", textField: "subject", device: "plain" },
  em_banner: { platform: "email", textField: "subject", device: "plain" },
  lp: { platform: "browser", textField: "headline", device: "desktop" },
  web_hero: { platform: "browser", textField: "headline", device: "desktop" },
  blog: { platform: "browser", textField: "title", device: "desktop" },
  deck: { platform: "plain", textField: "headline", device: "plain" },
  ooh: { platform: "plain", textField: "headline", device: "plain" },
  print: { platform: "plain", textField: "headline", device: "plain" },
  packaging: { platform: "plain", textField: "headline", device: "plain" },
  general: { platform: "plain", textField: "notes", device: "plain" },
  general_set: { platform: "plain", textField: "notes", device: "plain" },
};

export function postTemplate(format: string | null | undefined): PostTemplate {
  const d: Def = (format && TEMPLATES[format]) || { platform: "instagram" };
  return { story: false, ad: false, textField: "caption", textOnly: false, device: "phone", ...d };
}

// Words only: the post page shows no artwork for these.
export function isTextOnlyFormat(format: string | null | undefined): boolean {
  return postTemplate(format).textOnly;
}

// What a call-to-action button says when the copy has none.
export const DEFAULT_CTA = "Learn more";

// A desktop window's shape.
const WINDOW_RATIO = 1180 / 820;

// The small picture of a post in the table, the Board and the Calendar: a
// phone, a window for a web page, or the work alone in its own shape, by
// its picture once loaded, else its chosen size. A very long or wide one is
// cut to a shape that can still be seen.
export function miniFrame(
  format: string | null | undefined,
  size: { w: number; h: number } | null,
  artRatio: number | null,
  // The Timeline's: a social post in its work's own shape too, no phone.
  fit = false,
): { ratio: number; className: string } {
  const { device } = postTemplate(format);
  if (device === "phone" && !fit) return { ratio: 9 / 16, className: "" };
  if (device === "desktop") return { ratio: WINDOW_RATIO, className: " tablet" };
  const r = artRatio ?? (size ? size.w / size.h : 1);
  return { ratio: Math.min(3.5, Math.max(0.5, r)), className: ` plain${r < 1 ? " tall" : r > 2 ? " wide" : ""}${device === "phone" ? " fit" : ""}` };
}
