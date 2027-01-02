import { describe, expect, it, vi } from "vite-plus/test";
import {
  CirclePhysicsWorld,
  drawCircleFallbackLabel,
  extractLinkInitial,
  getContrastTextColor,
  type FallbackLabelCanvasContext,
} from "./links-physics";
import { normalizeThemeMode, resolveEffectiveMode } from "./theme-mode";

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