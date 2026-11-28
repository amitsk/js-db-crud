import { describe, expect, it } from "vitest";
import { centsToPrice, priceToCents } from "./money";
import { hashPassword, verifyPassword } from "./password";

describe("shared utilities", () => {
  it("converts monetary strings to cents and back without float drift", () => {
    const totalCents = priceToCents("0.10") + priceToCents("0.20");
    expect(totalCents).toBe(30);
    expect(centsToPrice(totalCents)).toBe("0.30");
    expect(priceToCents("1299.99")).toBe(129999);
    expect(centsToPrice(129999)).toBe("1299.99");
    expect(priceToCents("5")).toBe(500);
    expect(centsToPrice(500)).toBe("5.00");
  });

  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(hash).toContain(":");
    expect(hash).not.toContain("correct-horse-battery-staple");

    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
    await expect(verifyPassword("anything", "malformed-hash")).resolves.toBe(false);
  });
});
