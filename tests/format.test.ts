import { describe, expect, it } from "vitest";
import { formatLocalDateTime } from "@/lib/format";

describe("formatLocalDateTime", () => {
  it("shows a camera's time as recorded, without shifting zones", () => {
    expect(formatLocalDateTime("2024-03-12T10:42:00")).toBe("12. mars 2024 kl. 10.42");
    // Just before midnight stays on its day whatever zone the server runs in.
    expect(formatLocalDateTime("2008-12-31T23:59:59")).toBe("31. desember 2008 kl. 23.59");
    expect(formatLocalDateTime("2013-05-12")).toBe("12. mai 2013");
  });

  it("gives null for nothing or nonsense", () => {
    expect(formatLocalDateTime(null)).toBeNull();
    expect(formatLocalDateTime(undefined)).toBeNull();
    expect(formatLocalDateTime("i fjor")).toBeNull();
  });
});
