import { describe, expect, it } from "vitest";
import { detectLocale, rememberLocale, translator } from "./i18n";

describe("i18n", () => {
  it.each(["en", "zh-TW"] as const)("fills the step number and name in %s", (locale) => {
    const text = translator(locale)("action.removeStep", { n: 3, name: "圓形" });
    expect(text).toContain("3");
    expect(text).toContain("圓形");
    expect(text).not.toMatch(/[{}]/);
  });

  it("prefers the language picked earlier over the browser's", () => {
    expect(detectLocale()).toBe("en");
    rememberLocale("zh-TW");
    expect(detectLocale()).toBe("zh-TW");
  });
});
