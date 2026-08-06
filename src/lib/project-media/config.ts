export const PROJECT_MEDIA_PRIVATE_BUCKET = "project-media-private";
export const PROJECT_MEDIA_PUBLIC_BUCKET = "project-media-public";
export const PROJECT_MEDIA_MAX_BYTES = 8_388_608;
export const PROJECT_MEDIA_MAX_EDGE = 10_000;
export const PROJECT_MEDIA_MAX_PIXELS = 40_000_000;

export const projectMediaMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export type ProjectMediaMimeType = (typeof projectMediaMimeTypes)[number];
export type ProjectMediaSlot = "cover" | "thumbnail";

export const projectMediaMimeByExtension = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
} as const satisfies Record<string, ProjectMediaMimeType>;
