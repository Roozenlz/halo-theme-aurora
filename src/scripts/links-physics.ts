/**
 * Aurora interactive friend-link physics canvas.
 *
 * Clean TypeScript replacement for the legacy Box2D + jsmin + iframe stack.
 * Implements a 2D circle rigid-body world (gravity, impulse collision resolution,
 * boundary restitution, damping) rendered on a native <canvas> plus interactive
 * DOM-free hit testing. Supports:
 * - Pointer drag (spring-like target constraint) and flick velocity
 * - Click (short press without dragging) opens the friend site in a new tab
 * - Double click / "reshuffle" button respawns balls with fresh velocities
 * - ResizeObserver keeps the physics bounds aligned with the container
 */

export interface LinkPhysicsItem {
  name: string;
  url: string;
  logo: string;
}

export interface CircleBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  rotation: number;
  angularVelocity: number;
  color: string;
  logo?: HTMLImageElement | null;
  item?: LinkPhysicsItem;
}

export interface PhysicsWorldOptions {
  width: number;
  height: number;
  gravity?: number;
  restitution?: number;
  friction?: number;
  linearDamping?: number;
}

export class CirclePhysicsWorld {
  width: number;
  height: number;
  gravity: number;
  restitution: number;
  friction: number;
  linearDamping: number;
  bodies: CircleBody[] = [];

  constructor(options: PhysicsWorldOptions) {
    this.width = Math.max(options.width, 1);
    this.height = Math.max(options.height, 1);
    this.gravity = options.gravity ?? 980;
    this.restitution = options.restitution ?? 0.62;
    this.friction = options.friction ?? 0.08;
    this.linearDamping = options.linearDamping ?? 0.992;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(width, 1);
    this.height = Math.max(height, 1);
    for (const b of this.bodies) {
      b.x = Math.min(Math.max(b.x, b.radius), this.width - b.radius);
      b.y = Math.min(Math.max(b.y, b.radius), this.height - b.radius);
    }
  }

  addBody(body: CircleBody): CircleBody {
    this.bodies.push(body);
    return body;
  }

  removeBody(id: number): void {
    this.bodies = this.bodies.filter((b) => b.id !== id);
  }

  findBodyAt(x: number, y: number): CircleBody | null {
    for (let i = this.bodies.length - 1; i >= 0; i -= 1) {
      const b = this.bodies[i];
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.radius * b.radius) return b;
    }
    return null;
  }

  step(dtSeconds: number, clampedMaxDt = 1 / 30): void {
    const dt = Math.min(Math.max(dtSeconds, 0), clampedMaxDt);
    if (dt <= 0) return;

    for (const b of this.bodies) {
      b.vy += this.gravity * dt;
      b.vx *= this.linearDamping;
      b.vy *= this.linearDamping;
      b.angularVelocity *= 0.985;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rotation += b.angularVelocity * dt;
    }

    // Pairwise circle-circle impulse resolution with positional correction
    const bodies = this.bodies;
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq) || 0.0001;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const totalInvMass = 1 / a.mass + 1 / b.mass;

        // Positional correction prevents sinking
        const corr = (overlap / totalInvMass) * 0.85;
        a.x -= nx * corr * (1 / a.mass);
        a.y -= ny * corr * (1 / a.mass);
        b.x += nx * corr * (1 / b.mass);
        b.y += ny * corr * (1 / b.mass);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal > 0) continue;

        const impulse = (-(1 + this.restitution) * velAlongNormal) / totalInvMass;
        a.vx -= impulse * nx * (1 / a.mass);
        a.vy -= impulse * ny * (1 / a.mass);
        b.vx += impulse * nx * (1 / b.mass);
        b.vy += impulse * ny * (1 / b.mass);

        // Tangential friction impulse produces gentle rolling spin
        const tx = -ny;
        const ty = nx;
        const tangentVel = rvx * tx + rvy * ty;
        a.angularVelocity -= (tangentVel * 0.05) / a.radius;
        b.angularVelocity += (tangentVel * 0.05) / b.radius;
      }
    }

    // Boundary collisions
    for (const b of this.bodies) {
      if (b.x - b.radius < 0) {
        b.x = b.radius;
        b.vx = Math.abs(b.vx) * this.restitution;
      } else if (b.x + b.radius > this.width) {
        b.x = this.width - b.radius;
        b.vx = -Math.abs(b.vx) * this.restitution;
      }
      if (b.y - b.radius < 0) {
        b.y = b.radius;
        b.vy = Math.abs(b.vy) * this.restitution;
      } else if (b.y + b.radius > this.height) {
        b.y = this.height - b.radius;
        b.vy = -Math.abs(b.vy) * this.restitution;
        b.vx *= 1 - this.friction;
      }
    }
  }
}

const PALETTE = ["#24c6dc", "#5433ff", "#ff0099", "#7d55ff", "#c4b6ff", "#4f46e5"];
const CJK_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/;
const VALID_START_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af\p{Script=Latin}\p{Nd}]/u;

/**
 * Extracts a crisp monogram label for a friend-link ball when its avatar cannot be rendered.
 * - CJK/Han/Kana/Hangul: returns the first meaningful CJK character.
 * - Latin/alphanumeric: returns 1-2 uppercase initials (ignoring leading spaces/symbols).
 * - Empty or symbol-only input: falls back to "?".
 */
export function extractLinkInitial(name: string | null | undefined): string {
  if (!name) return "?";
  const trimmed = name.trim();
  if (!trimmed) return "?";

  let startIdx = -1;
  for (let i = 0; i < trimmed.length; i += 1) {
    if (VALID_START_RE.test(trimmed[i])) {
      startIdx = i;
      break;
    }
  }
  if (startIdx < 0) return "?";

  const slice = trimmed.slice(startIdx);
  if (CJK_CHAR_RE.test(slice[0])) {
    return slice[0];
  }

  const words = slice.split(/[^\p{Script=Latin}\p{Nd}]+/u).filter((token) => token.length > 0);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  if (words.length === 1) {
    return words[0][0].toUpperCase();
  }
  return "?";
}

/** Chooses dark or white text color for sufficient contrast against a hex circle background. */
export function getContrastTextColor(hexColor: string): string {
  const hex = hexColor.replace(/^#/, "").trim();
  const normalized =
    hex.length === 3
      ? hex
          .split("")
          .map((c) => c + c)
          .join("")
      : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return "#ffffff";
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.35 ? "#111827" : "#ffffff";
}

export type FallbackLabelCanvasContext = Pick<
  CanvasRenderingContext2D,
  "save" | "restore" | "fillText" | "fillStyle" | "font" | "textAlign" | "textBaseline"
>;

/** Draws the centered fallback monogram inside a circle body when its avatar fails or is absent. */
export function drawCircleFallbackLabel(ctx: FallbackLabelCanvasContext, body: CircleBody): string {
  const label = extractLinkInitial(body.item?.name);
  const fontSize = Math.max(12, Math.round(body.radius * (label.length >= 2 ? 0.66 : 0.84)));
  ctx.save();
  ctx.fillStyle = getContrastTextColor(body.color);
  ctx.font = `700 ${fontSize}px "Rubik", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, body.x, body.y + 0.5);
  ctx.restore();
  return label;
}

function loadImage(src: string): HTMLImageElement | null {
  if (!src) return null;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.referrerPolicy = "no-referrer";
  img.src = src;
  return img;
}

export function initLinksPhysics(): void {
  const container = document.querySelector<HTMLElement>("[data-aurora-links-canvas]");
  if (!container) return;

  const canvas = container.querySelector<HTMLCanvasElement>("canvas");
  if (!canvas) return;

  const isLinkPhysicsItem = (v: unknown): v is LinkPhysicsItem =>
    typeof v === "object" &&
    v !== null &&
    "logo" in v &&
    typeof v.logo === "string" &&
    "url" in v &&
    typeof v.url === "string" &&
    "name" in v &&
    typeof v.name === "string";

  let items: LinkPhysicsItem[] = [];
  const domItems = Array.from(document.querySelectorAll<HTMLElement>("[data-aurora-link-item]"));
  if (domItems.length > 0) {
    items = domItems
      .map((el) => ({
        name: el.dataset.linkName || "",
        url: el.dataset.linkUrl || "",
        logo: el.dataset.linkLogo || "",
      }))
      .filter((item) => Boolean(item.logo || item.name));
  } else {
    const scriptEl = document.querySelector<HTMLScriptElement>(
      "script[type='application/json'][data-aurora-links-data]",
    );
    if (scriptEl) {
      try {
        const parsed: unknown = JSON.parse(scriptEl.textContent || "[]");
        if (Array.isArray(parsed)) {
          items = parsed.filter(isLinkPhysicsItem);
        }
      } catch {
        items = [];
      }
    }
  }
  if (items.length === 0) {
    container.hidden = true;
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const rect = container.getBoundingClientRect();
  const world = new CirclePhysicsWorld({ width: rect.width, height: rect.height });
  let nextId = 1;

  const populate = () => {
    world.bodies = [];
    nextId = 1;
    const shuffled = [...items].sort(() => Math.random() - 0.5);
    const count = Math.min(Math.max(shuffled.length, 10), 28);
    const baseRadius = Math.max(26, Math.min(46, world.width / 18));

    for (let i = 0; i < count; i += 1) {
      const item = shuffled[i % shuffled.length];
      const radius = Math.round(baseRadius * (0.78 + Math.random() * 0.5));
      world.addBody({
        id: nextId++,
        x: radius + Math.random() * Math.max(10, world.width - radius * 2),
        y: -radius - Math.random() * 260,
        vx: (Math.random() - 0.5) * 320,
        vy: Math.random() * 80,
        radius,
        mass: (radius * radius) / 600,
        rotation: 0,
        angularVelocity: (Math.random() - 0.5) * 2,
        color: PALETTE[i % PALETTE.length],
        logo: loadImage(item.logo),
        item,
      });
    }
  };

  populate();

  const handleResize = () => {
    const bounds = container.getBoundingClientRect();
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    world.resize(bounds.width, bounds.height);
  };
  handleResize();
  new ResizeObserver(handleResize).observe(container);

  let dragged: CircleBody | null = null;
  let dragTarget = { x: 0, y: 0 };
  let prevTarget = { x: 0, y: 0, time: 0 };
  let downPoint = { x: 0, y: 0, time: 0 };
  let flickVelocity = { x: 0, y: 0 };

  const localPoint = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  canvas.addEventListener("pointerdown", (e) => {
    const p = localPoint(e);
    canvas.setPointerCapture(e.pointerId);
    const body = world.findBodyAt(p.x, p.y);
    dragged = body;
    dragTarget = { x: p.x, y: p.y };
    downPoint = { x: p.x, y: p.y, time: performance.now() };
    prevTarget = { x: p.x, y: p.y, time: performance.now() };
    flickVelocity = { x: 0, y: 0 };
    if (body) {
      body.vx = 0;
      body.vy = 0;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!dragged) return;
    const p = localPoint(e);
    const now = performance.now();
    const dt = Math.max((now - prevTarget.time) / 1000, 0.008);
    flickVelocity = {
      x: 0.6 * flickVelocity.x + 0.4 * ((p.x - prevTarget.x) / dt),
      y: 0.6 * flickVelocity.y + 0.4 * ((p.y - prevTarget.y) / dt),
    };
    prevTarget = { x: p.x, y: p.y, time: now };
    dragTarget = { x: p.x, y: p.y };
  });

  const releasePointer = (e: PointerEvent) => {
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    const body = dragged;
    const p = localPoint(e);
    const dist = Math.hypot(p.x - downPoint.x, p.y - downPoint.y);
    const elapsed = performance.now() - downPoint.time;
    dragged = null;

    if (body) {
      body.vx = Math.max(-950, Math.min(950, flickVelocity.x));
      body.vy = Math.max(-950, Math.min(950, flickVelocity.y));
      if (dist < 8 && elapsed < 350 && body.item?.url) {
        window.open(body.item.url, "_blank", "noopener,noreferrer");
      }
    } else if (dist < 12 && elapsed < 350) {
      // Click on empty space drops a new friend logo ball at pointer position
      spawnAt(p.x, p.y);
    }
  };

  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", () => {
    dragged = null;
  });

  canvas.addEventListener("dblclick", (e) => {
    e.preventDefault();
    populate();
  });

  document.querySelectorAll<HTMLElement>("[data-aurora-links-refresh]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      populate();
    });
  });

  const spawnAt = (x: number, y: number) => {
    const item = items[Math.floor(Math.random() * items.length)];
    const radius = 36;
    if (world.bodies.length > 40) world.bodies.splice(0, 1);
    world.addBody({
      id: nextId++,
      x: Math.min(Math.max(x, radius), world.width - radius),
      y: Math.min(Math.max(y, radius), world.height - radius),
      vx: (Math.random() - 0.5) * 200,
      vy: -120,
      radius,
      mass: (radius * radius) / 600,
      rotation: 0,
      angularVelocity: 1,
      color: PALETTE[nextId % PALETTE.length],
      logo: loadImage(item.logo),
      item,
    });
  };

  let lastFrame = performance.now();
  const render = (now: number) => {
    const dt = Math.min((now - lastFrame) / 1000, 1 / 30);
    lastFrame = now;

    if (dragged) {
      const stiffness = 18;
      dragged.vx = (dragTarget.x - dragged.x) * stiffness;
      dragged.vy = (dragTarget.y - dragged.y) * stiffness;
    }

    world.step(dt);

    ctx.clearRect(0, 0, world.width, world.height);
    for (const b of world.bodies) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.stroke();

      let drewImage = false;
      if (b.logo && b.logo.complete && b.logo.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius - 2, 0, Math.PI * 2);
        ctx.clip();
        try {
          ctx.drawImage(b.logo, b.x - b.radius + 2, b.y - b.radius + 2, (b.radius - 2) * 2, (b.radius - 2) * 2);
          drewImage = true;
        } catch {
          // Tainted image draw guard; fall back to crisp monogram below.
        }
        ctx.restore();
      }
      if (!drewImage) {
        drawCircleFallbackLabel(ctx, b);
      }
      ctx.restore();
    }

    requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
}

export function initLinkCards(): void {
  const randomBtn = document.querySelector<HTMLElement>("[data-aurora-random-link]");
  if (!randomBtn) return;
  randomBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-aurora-link-url]"))
      .map((a) => a.href)
      .filter(Boolean);
    if (links.length > 0) {
      window.open(links[Math.floor(Math.random() * links.length)], "_blank", "noopener,noreferrer");
    }
  });
}