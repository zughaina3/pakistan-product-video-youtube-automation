import { describe, expect, it } from "vitest";
import fs from "fs";
import {
  createSignedState,
  decryptSecret,
  encryptSecret,
  verifySignedState,
} from "../src/lib/crypto";
import { isValidTimeZone, zonedWallTimeToUtc } from "../src/lib/timezone";
import { buildStorageKey, validateUploadSpec } from "../src/lib/storage";
import { resolveProject1Files } from "../src/lib/phase-loaders";

describe("Security & Token Encryption", () => {
  it("encrypts and decrypts OAuth tokens via AES-256-GCM", () => {
    const token = "1//0gFakeRefreshTokenForUnitTest_9988";
    const encrypted = encryptSecret(token);
    expect(encrypted).not.toContain(token);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(token);
  });

  it("rejects tampered ciphertext", () => {
    const encrypted = encryptSecret("secret-access-token");
    const [iv, tag, data] = encrypted.split(":");
    const tampered = `${iv}:${tag}:AAAA${data.slice(4)}`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("verifies signed OAuth CSRF state and rejects tampering", () => {
    const state = createSignedState({ userId: "usr_1", nonce: "abc" });
    const verified = verifySignedState<{ userId: string; nonce: string }>(state);
    expect(verified).toEqual({ userId: "usr_1", nonce: "abc" });
    expect(verifySignedState(`${state}x`)).toBeNull();
  });
});

describe("Timezone Scheduling Conversion", () => {
  it("validates IANA timezones", () => {
    expect(isValidTimeZone("Asia/Karachi")).toBe(true);
    expect(isValidTimeZone("Invalid/Zone")).toBe(false);
  });

  it("converts Asia/Karachi PKT (UTC+5) wall time to exact UTC instant", () => {
    // 2026-12-05 20:30 PKT == 2026-12-05 15:30:00Z
    const utcDate = zonedWallTimeToUtc("2026-12-05T20:30", "Asia/Karachi");
    expect(utcDate.toISOString()).toBe("2026-12-05T15:30:00.000Z");
  });
});

describe("Cloudflare R2 Upload Validation", () => {
  it("accepts valid video MIME types and rejects unsupported formats", () => {
    expect(
      validateUploadSpec({ kind: "video", mimeType: "video/mp4", sizeBytes: 10_000_000 }).ok
    ).toBe(true);
    expect(
      validateUploadSpec({ kind: "video", mimeType: "video/webm", sizeBytes: 5_000_000 }).ok
    ).toBe(true);
    expect(
      validateUploadSpec({ kind: "video", mimeType: "application/x-msdownload", sizeBytes: 1024 })
        .ok
    ).toBe(false);
  });

  it("validates image size and MIME types", () => {
    expect(
      validateUploadSpec({ kind: "image", mimeType: "image/jpeg", sizeBytes: 1024 * 1024 }).ok
    ).toBe(true);
    expect(
      validateUploadSpec({ kind: "image", mimeType: "image/gif", sizeBytes: 1024 }).ok
    ).toBe(false);
  });

  it("builds sanitized project-scoped R2 storage keys", () => {
    const key = buildStorageKey({
      kind: "video",
      projectId: "proj_123",
      filename: "Lawn Shoot (Final)!.mp4",
    });
    expect(key.startsWith("projects/proj_123/videos/")).toBe(true);
    expect(key).not.toContain(" ");
  });
});

describe("Project 1 Grounding Source Verification", () => {
  it("resolves authentic Project 1 CSV files on disk without synthetic fallback", () => {
    const resolved = resolveProject1Files();
    expect(resolved.videosFile).not.toBeNull();
    expect(resolved.commentsFile).not.toBeNull();
    if (resolved.videosFile) {
      const content = fs.readFileSync(resolved.videosFile, "utf8");
      expect(content).toContain("nobuDXea8Sc");
      expect(content).toContain("Maria.B");
    }
  });
});
