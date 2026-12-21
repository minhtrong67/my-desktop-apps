import type { Category, Options } from "../lib/types";

export const categoryIds: Category[] = ["image", "video", "audio", "document", "data"];

export function isConvertible(id: string): id is Category {
  return (categoryIds as string[]).includes(id);
}

export const heights = [0, 2160, 1440, 1080, 720, 480, 360];
export const fpsList = [0, 24, 30, 60];

/** Detect which converter should handle a file by its extension. */
export const extToCategory: Record<string, Category> = {};
const add = (cat: Category, exts: string[]) => exts.forEach((e) => (extToCategory[e] ??= cat));
add("image", ["jpg", "jpeg", "png", "webp", "gif", "bmp", "tif", "tiff", "ico"]);
add("video", ["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv", "mpg", "mpeg", "3gp", "m4v", "ts"]);
add("audio", ["mp3", "wav", "flac", "aac", "m4a", "ogg", "oga", "opus", "wma", "aiff", "aif"]);
add("data", ["json", "yaml", "yml", "toml", "csv", "tsv", "xml"]);
add("document", ["doc", "docx", "odt", "rtf", "txt", "html", "htm", "xls", "xlsx", "ods", "ppt", "pptx", "odp"]);

export function defaultOptions(category: Category, s: { imageQuality: number; videoCrf: number; audioBitrate: number; compressionLevel: number }): Options {
  switch (category) {
    case "image": return { quality: s.imageQuality, rotate: 0, level: s.compressionLevel };
    case "video": return { crf: s.videoCrf, videoCodec: "auto", audioBitrate: s.audioBitrate, rotate: 0 };
    case "audio": return { audioBitrate: s.audioBitrate };
    case "data": return { pretty: true, inferTypes: true, delimiter: "" };
    case "document": return {};
  }
}

export const defaultTarget: Record<Category, string> = { image: "webp", video: "mp4", audio: "mp3", data: "json", document: "pdf" };
