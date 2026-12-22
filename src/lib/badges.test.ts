import { describe, expect, it } from "vitest";
import { buildBadgeSvg, escapeXml } from "./badges";

describe("project badges", () => {
  it("escapes XML special characters", () => {
    expect(escapeXml(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&apos;y&apos;&lt;/script&gt;",
    );
  });

  it("builds a valid SVG without injecting markup", () => {
    const { svg, width } = buildBadgeSvg({
      fullName: `owner/<img src=x onerror="alert(1)">`,
      stars: 1234,
    });
    expect(width).toBeGreaterThan(160);
    expect(svg).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(svg).not.toContain("<img");
    expect(svg).toContain("1,234");
  });

  it("truncates very long repository names", () => {
    const { svg } = buildBadgeSvg({ fullName: "a".repeat(60), stars: 0 });
    expect(svg).toContain("…");
  });

  it("ignores invalid star counts", () => {
    const { svg } = buildBadgeSvg({ fullName: "owner/repo", stars: Number.NaN });
    expect(svg).toContain("★ 0");
  });
});
