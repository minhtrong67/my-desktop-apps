import { describe, expect, it } from "vitest";
import { basename, dirname, formatBytes, formatDuration } from "./format";
import { extToCategory, defaultOptions } from "../pages/converterConfig";

describe("format helpers", () => {
  it("formats bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
  it("formats durations", () => {
    expect(formatDuration(500)).toBe("500 ms");
    expect(formatDuration(65_000)).toBe("1m 5s");
  });
  it("splits Windows and POSIX paths", () => {
    expect(basename("C:\\a\\b\\file.png")).toBe("file.png");
    expect(dirname("C:\\a\\b\\file.png")).toBe("C:\\a\\b");
    expect(basename("/x/y.txt")).toBe("y.txt");
  });
});

describe("converter config", () => {
  it("routes extensions to the right converter", () => {
    expect(extToCategory["png"]).toBe("image");
    expect(extToCategory["mkv"]).toBe("video");
    expect(extToCategory["flac"]).toBe("audio");
    expect(extToCategory["yml"]).toBe("data");
    expect(extToCategory["docx"]).toBe("document");
    expect(extToCategory["tgz"]).toBeUndefined();
  });
  it("seeds default options from settings", () => {
    const o = defaultOptions("image", { imageQuality: 70, videoCrf: 20, audioBitrate: 128, compressionLevel: 5 });
    expect(o.quality).toBe(70);
    expect(defaultOptions("video", { imageQuality: 1, videoCrf: 20, audioBitrate: 128, compressionLevel: 5 }).crf).toBe(20);
  });
});
