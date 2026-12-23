import { describe, expect, it, vi } from "vitest";
import { TechavenApiError } from "@/integrations/techaven/client";
import { fetchOrNull, isNotFoundError } from "./resolve-catalog";

const apiError = (status: number) =>
  new TechavenApiError(`Request failed (${status})`, status, null);

describe("fetchOrNull", () => {
  it("returns data on success", async () => {
    await expect(fetchOrNull(async () => "ok", 0)).resolves.toBe("ok");
  });

  it("returns null only for a confirmed 404, without retrying", async () => {
    const request = vi.fn().mockRejectedValue(apiError(404));
    await expect(fetchOrNull(request, 0)).resolves.toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("retries once after a transient failure and returns the data", async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue("ok");
    await expect(fetchOrNull(request, 0)).resolves.toBe("ok");
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("throws (so the error screen shows) when a 5xx persists", async () => {
    const request = vi.fn().mockRejectedValue(apiError(502));
    await expect(fetchOrNull(request, 0)).rejects.toBeInstanceOf(TechavenApiError);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("throws on a persistent network error instead of reporting not found", async () => {
    const request = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(fetchOrNull(request, 0)).rejects.toThrow("fetch failed");
  });

  it("isNotFoundError only matches API 404s", () => {
    expect(isNotFoundError(apiError(404))).toBe(true);
    expect(isNotFoundError(apiError(500))).toBe(false);
    expect(isNotFoundError(new Error("x"))).toBe(false);
  });
});
