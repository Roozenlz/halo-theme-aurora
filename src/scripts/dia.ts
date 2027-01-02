/**
 * Aurora Dia mascot interactive controller (1:1 port of upstream Dia.vue).
 * Pure helpers are exported for unit testing.
 */

export interface EyeOffset {
  x: number;
  y: number;
}

export function computeEyeOffset(
  pointerX: number,
  pointerY: number,
  centerX: number,
  centerY: number,
  maxOffset = 4,
): EyeOffset {
  const dx = pointerX - centerX;
  const dy = pointerY - centerY;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || !Number.isFinite(dist)) return { x: 0, y: 0 };
  const scale = Math.min(maxOffset, dist / 40) / dist;
  return {
    x: Number((dx * scale).toFixed(2)),
    y: Number((dy * scale).toFixed(2)),
  };
}

export function pickDiaGreetingKey(hour: number): "morning" | "afternoon" | "evening" | "night" {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 18) return "afternoon";
  if (h >= 18 && h < 23) return "evening";
  return "night";
}

export function initDia(): void {
  const container = document.getElementById("bot-container");
  const dia = document.getElementById("Aurora-Dia");
  const eyes = document.getElementById("Aurora-Dia--eyes");
  const leftEye = document.getElementById("Aurora-Dia--left-eye");
  const rightEye = document.getElementById("Aurora-Dia--right-eye");
  const tipsWrapper = document.getElementById("Aurora-Dia--tips-wrapper");
  const tipsText = document.getElementById("Aurora-Dia--tips");

  if (!container || !dia || !eyes) return;

  let moveTimer: number | null = null;
  let tipTimer: number | null = null;

  const showTip = (message?: string, duration = 4200) => {
    if (!tipsWrapper || !tipsText) return;
    if (message) tipsText.textContent = message;
    tipsWrapper.classList.add("active");
    if (tipTimer) window.clearTimeout(tipTimer);
    tipTimer = window.setTimeout(() => {
      tipsWrapper.classList.remove("active");
    }, duration);
  };

  const defaultTip = container.dataset.tip || tipsText?.textContent || "";

  dia.addEventListener("click", () => {
    dia.classList.toggle("active");
    showTip(defaultTip, 3800);
  });

  dia.addEventListener("mouseenter", () => {
    showTip(defaultTip, 4500);
  });

  document.addEventListener(
    "mousemove",
    (event) => {
      const rect = dia.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const offset = computeEyeOffset(
        event.clientX,
        event.clientY,
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      const transform = `translate(${offset.x}px, ${offset.y}px)`;
      if (leftEye) leftEye.style.transform = transform;
      if (rightEye) rightEye.style.transform = transform;
      eyes.classList.add("moving");

      if (moveTimer) window.clearTimeout(moveTimer);
      moveTimer = window.setTimeout(() => {
        eyes.classList.remove("moving");
        if (leftEye) leftEye.style.transform = "";
        if (rightEye) rightEye.style.transform = "";
      }, 650);
    },
    { passive: true },
  );

  // React to copy events with a gentle tip
  document.addEventListener("copy", () => {
    const copyTip = container.dataset.copyTip || window.auroraConfig?.copyToast;
    if (copyTip) showTip(copyTip, 3200);
  });
}