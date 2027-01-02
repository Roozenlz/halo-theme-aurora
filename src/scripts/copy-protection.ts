export function buildCopyAttribution(title: string, url: string, license: string): string {
  return `\n\n---\n${title}\n${url}\nLicense: ${license}`;
}

export function initCopyProtection(): void {
  const attrEnabled = document.documentElement.getAttribute("data-copy-protection") === "true";
  const enabled = window.auroraConfig?.copyProtection ?? attrEnabled;
  if (!enabled) return;

  const license =
    window.auroraConfig?.copyLicense || document.documentElement.getAttribute("data-copy-license") || "CC BY-NC-SA 4.0";
  const toastMessage = window.auroraConfig?.copyToast || "";

  let toastTimer: number | null = null;
  let progressInterval: number | null = null;

  const showToast = () => {
    if (!toastMessage) return;
    let el = document.querySelector<HTMLElement>("[data-aurora-copy-toast]");
    let bar: HTMLElement | null = null;
    if (!el) {
      el = document.createElement("div");
      el.dataset.auroraCopyToast = "1";
      el.className = "aurora-copy-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");

      const msgSpan = document.createElement("span");
      msgSpan.dataset.auroraCopyToastText = "1";
      bar = document.createElement("div");
      bar.className = "aurora-copy-toast__bar";
      el.appendChild(msgSpan);
      el.appendChild(bar);
      document.body.appendChild(el);
    } else {
      bar = el.querySelector<HTMLElement>(".aurora-copy-toast__bar");
    }

    const msgSpan = el.querySelector<HTMLElement>("[data-aurora-copy-toast-text]");
    if (msgSpan) msgSpan.textContent = toastMessage;
    else el.textContent = toastMessage;

    if (bar) bar.style.width = "100%";
    el.hidden = false;
    window.requestAnimationFrame(() => el?.classList.add("open"));

    if (progressInterval) window.clearInterval(progressInterval);
    let pct = 100;
    progressInterval = window.setInterval(() => {
      pct = Math.max(0, pct - 20);
      if (bar) bar.style.width = `${pct}%`;
      if (pct === 0 && progressInterval) {
        window.clearInterval(progressInterval);
        progressInterval = null;
      }
    }, 800);

    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      if (el) {
        el.classList.remove("open");
        window.setTimeout(() => {
          if (el && !el.classList.contains("open")) el.hidden = true;
        }, 320);
      }
    }, 5000);
  };

  document.addEventListener("copy", (event) => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const target = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement;
    if (!target || !target.closest(".halo-content, .post-content")) return;
    if (target.closest("pre, code")) return;

    const text = selection.toString();
    if (text.length < 40 || !event.clipboardData) return;

    const attribution = buildCopyAttribution(document.title, window.location.href, license);
    event.clipboardData.setData("text/plain", text + attribution);
    event.preventDefault();
    showToast();
  });
}