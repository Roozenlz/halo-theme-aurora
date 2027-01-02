import { describe, expect, it, vi } from "vite-plus/test";
import {
  CirclePhysicsWorld,
  drawCircleFallbackLabel,
  extractLinkInitial,
  getContrastTextColor,
  type FallbackLabelCanvasContext,
} from "./links-physics";
import { normalizeThemeMode, resolveEffectiveMode } from "./theme-mode";
import { buildLineNumbersGutter } from "./code-toolbar";
import { computeEyeOffset, pickDiaGreetingKey } from "./dia";
import { clampLightboxIndex } from "./lightbox";
import { buildCopyAttribution } from "./copy-protection";

describe("theme-mode pure helpers", () => {
  it("normalizes valid preferences and falls back for unknown inputs", () => {
    expect(normalizeThemeMode("dark")).toBe("dark");
    expect(normalizeThemeMode("light")).toBe("light");
    expect(normalizeThemeMode("auto")).toBe("auto");
    expect(normalizeThemeMode("solarized", "light")).toBe("light");
    expect(normalizeThemeMode(null, "auto")).toBe("auto");
  });

  it("resolves effective light/dark mode based on system preference", () => {
    expect(resolveEffectiveMode("auto", true)).toBe("dark");
    expect(resolveEffectiveMode("auto", false)).toBe("light");
    expect(resolveEffectiveMode("dark", false)).toBe("dark");
    expect(resolveEffectiveMode("light", true)).toBe("light");
  });
});

describe("CirclePhysicsWorld physics invariants", () => {
  it("applies gravity and bounces bodies inside world bounds", () => {
    const world = new CirclePhysicsWorld({ width: 400, height: 200, gravity: 1000, restitution: 0.6 });
    const body = world.addBody({
      id: 1,
      x: 200,
      y: 190,
      vx: 0,
      vy: 100,
      radius: 20,
      mass: 1,
      rotation: 0,
      angularVelocity: 0,
      color: "#24c6dc",
    });

    world.step(1 / 60);
    expect(body.y).toBe(180);
    expect(body.vy).toBeLessThan(0);
  });

  it("separates overlapping circles and hit-tests pointer positions", () => {
    const world = new CirclePhysicsWorld({ width: 400, height: 300, gravity: 0, restitution: 0.5 });
    const a = world.addBody({
      id: 1,
      x: 100,
      y: 100,
      vx: 50,
      vy: 0,
      radius: 30,
      mass: 1,
      rotation: 0,
      angularVelocity: 0,
      color: "#5433ff",
    });
    const b = world.addBody({
      id: 2,
      x: 120,
      y: 100,
      vx: -50,
      vy: 0,
      radius: 30,
      mass: 1,
      rotation: 0,
      angularVelocity: 0,
      color: "#ff0099",
    });

    world.step(1 / 60);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    expect(dist).toBeGreaterThan(20);
    expect(a.vx).toBeLessThan(0);
    expect(b.vx).toBeGreaterThan(0);

    expect(world.findBodyAt(a.x, a.y)?.id).toBe(1);
    expect(world.findBodyAt(390, 290)).toBeNull();
  });

  it("clamps body coordinates when container resizes smaller", () => {
    const world = new CirclePhysicsWorld({ width: 600, height: 400 });
    const body = world.addBody({
      id: 1,
      x: 550,
      y: 350,
      vx: 0,
      vy: 0,
      radius: 25,
      mass: 1,
      rotation: 0,
      angularVelocity: 0,
      color: "#24c6dc",
    });

    world.resize(200, 150);
    expect(body.x).toBe(175);
    expect(body.y).toBe(125);
  });
});

describe("friend-link avatar fallback monogram helpers", () => {
  it("extracts CJK first characters, Latin initials, and ? fallback correctly", () => {
    expect(extractLinkInitial("小明的博客")).toBe("小");
    expect(extractLinkInitial("  【官方】Aurora")).toBe("官");
    expect(extractLinkInitial("さくらノート")).toBe("さ");
    expect(extractLinkInitial("한글 블로그")).toBe("한");
    expect(extractLinkInitial("Halo Blog")).toBe("HB");
    expect(extractLinkInitial("halo-theme-aurora")).toBe("HT");
    expect(extractLinkInitial("  _dev.site!")).toBe("DS");
    expect(extractLinkInitial("Aurora")).toBe("A");
    expect(extractLinkInitial("Café Note")).toBe("CN");
    expect(extractLinkInitial("🚀 Aurora")).toBe("A");
    expect(extractLinkInitial("404 Lab")).toBe("4L");
    expect(extractLinkInitial("")).toBe("?");
    expect(extractLinkInitial("   ")).toBe("?");
    expect(extractLinkInitial("!@#$%")).toBe("?");
    expect(extractLinkInitial(null)).toBe("?");
    expect(extractLinkInitial(undefined)).toBe("?");
  });

  it("selects readable foreground contrast colors for palette backgrounds", () => {
    expect(getContrastTextColor("#24c6dc")).toBe("#111827");
    expect(getContrastTextColor("#c4b6ff")).toBe("#111827");
    expect(getContrastTextColor("#5433ff")).toBe("#ffffff");
    expect(getContrastTextColor("#4f46e5")).toBe("#ffffff");
    expect(getContrastTextColor("#ff0099")).toBe("#ffffff");
    expect(getContrastTextColor("#fff")).toBe("#111827");
    expect(getContrastTextColor("not-a-hex")).toBe("#ffffff");
  });

  it("draws centered high-contrast fallback text on canvas", () => {
    const save = vi.fn();
    const restore = vi.fn();
    const fillText = vi.fn();
    const mockCtx: FallbackLabelCanvasContext = {
      save,
      restore,
      fillText,
      fillStyle: "",
      font: "",
      textAlign: "left",
      textBaseline: "alphabetic",
    };

    const label = drawCircleFallbackLabel(mockCtx, {
      id: 1,
      x: 120,
      y: 80,
      vx: 0,
      vy: 0,
      radius: 40,
      mass: 1,
      rotation: 0,
      angularVelocity: 0,
      color: "#24c6dc",
      item: { name: "  Halo Blog ", url: "https://halo.run", logo: "" },
    });

    expect(label).toBe("HB");
    expect(save).toHaveBeenCalledOnce();
    expect(restore).toHaveBeenCalledOnce();
    expect(mockCtx.fillStyle).toBe("#111827");
    expect(mockCtx.textAlign).toBe("center");
    expect(mockCtx.textBaseline).toBe("middle");
    expect(fillText).toHaveBeenCalledWith("HB", 120, 80.5);
  });
});

describe("code-toolbar non-destructive line numbers", () => {
  it("builds a separate line-number gutter without wiping Prism token markup", () => {
    interface FakeNode {
      tagName: string;
      className: string;
      textContent: string;
      attrs: Record<string, string>;
      children: FakeNode[];
      setAttribute(k: string, v: string): void;
      appendChild(child: FakeNode): FakeNode;
    }
    const created: FakeNode[] = [];
    const fakeDoc = {
      createElement(tagName: string): FakeNode {
        const node: FakeNode = {
          tagName,
          className: "",
          textContent: "",
          attrs: {},
          children: [],
          setAttribute(k: string, v: string) {
            node.attrs[k] = v;
          },
          appendChild(child: FakeNode) {
            node.children.push(child);
            return child;
          },
        };
        created.push(node);
        return node;
      },
    };
    vi.stubGlobal("document", fakeDoc);

    const fakeCode = {
      textContent: "const a = 1;\nconst b = 2;\nconsole.log(a + b);\n",
      innerHTML:
        '<span class="token keyword">const</span> a = 1;\n<span class="token keyword">const</span> b = 2;\nconsole.log(a + b);\n',
    };

    const gutter = buildLineNumbersGutter(fakeCode);
    const createdGutter = created[0];

    expect(gutter).not.toBeNull();
    expect(createdGutter.className).toBe("aurora-code-lines");
    expect(createdGutter.attrs["aria-hidden"]).toBe("true");
    expect(createdGutter.children.map((c) => c.textContent)).toEqual(["1", "2", "3"]);
    // Crucial: Prism highlighted innerHTML must stay completely untouched!
    expect(fakeCode.innerHTML).toContain('class="token keyword"');
    expect(fakeCode.textContent).toBe("const a = 1;\nconst b = 2;\nconsole.log(a + b);\n");

    vi.unstubAllGlobals();
  });
});

describe("Phase 2B interactive module pure helpers", () => {
  it("computes bounded Dia eye-tracking offsets and greetings", () => {
    expect(computeEyeOffset(100, 100, 100, 100)).toEqual({ x: 0, y: 0 });
    const far = computeEyeOffset(1000, 100, 100, 100, 4);
    expect(Math.hypot(far.x, far.y)).toBeLessThanOrEqual(4.01);
    expect(far.x).toBeGreaterThan(0);

    expect(pickDiaGreetingKey(8)).toBe("morning");
    expect(pickDiaGreetingKey(14)).toBe("afternoon");
    expect(pickDiaGreetingKey(20)).toBe("evening");
    expect(pickDiaGreetingKey(2)).toBe("night");
  });

  it("wraps lightbox slide indices cleanly in both directions", () => {
    expect(clampLightboxIndex(0, 3)).toBe(0);
    expect(clampLightboxIndex(3, 3)).toBe(0);
    expect(clampLightboxIndex(-1, 3)).toBe(2);
    expect(clampLightboxIndex(2, 0)).toBe(0);
  });

  it("formats copy protection attribution text", () => {
    const out = buildCopyAttribution("Hello Aurora", "https://example.com/post", "CC BY-NC-SA 4.0");
    expect(out).toContain("Hello Aurora");
    expect(out).toContain("https://example.com/post");
    expect(out).toContain("License: CC BY-NC-SA 4.0");
  });
});