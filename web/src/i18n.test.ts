import { afterEach, describe, expect, it, vi } from "vitest";
import { detectLocale, t } from "./i18n";

describe("i18n", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns en when navigator is undefined", () => {
    // Simulate SSR-like environment without navigator
    vi.stubGlobal("navigator", undefined);
    expect(detectLocale()).toBe("en");
  });

  it("returns zh-TW for zh-TW navigator language", () => {
    vi.stubGlobal("navigator", { language: "zh-TW" });
    expect(detectLocale()).toBe("zh-TW");
  });

  it("returns zh-TW for zh-hant language", () => {
    vi.stubGlobal("navigator", { language: "zh-hant" });
    expect(detectLocale()).toBe("zh-TW");
  });

  it("returns zh-TW for bare zh language", () => {
    vi.stubGlobal("navigator", { language: "zh" });
    expect(detectLocale()).toBe("zh-TW");
  });

  it("returns en for other languages", () => {
    vi.stubGlobal("navigator", { language: "ja" });
    expect(detectLocale()).toBe("en");
  });

  it("t returns key when missing from both locales", () => {
    expect(t("en", "missing.key")).toBe("missing.key");
  });

  it("t substitutes variables", () => {
    expect(t("en", "app.currentSteps", { count: 5 })).toBe("Current steps: 5");
  });

  it("t falls back to en for unknown locale key in zh-TW", () => {
    expect(t("zh-TW", "app.finalResult")).toBe("最終展開結果");
  });

  it("t falls back to en bundle when locale is unknown", () => {
    expect(t("fr" as "en", "app.title")).toBe("PaperCut (M1 Scaffold)");
  });
});
