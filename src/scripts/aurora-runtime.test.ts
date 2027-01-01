import { describe, expect, it } from "vite-plus/test";
import { CirclePhysicsWorld } from "./links-physics";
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