/**
 * Safe Twikoo compatibility without jQuery and without innerHTML for remote content.
 * All remote strings are assigned via textContent; image URLs are restricted to http(s)/relative.
 */

declare global {
  interface Window {
    twikoo?: {
      init: (options: Record<string, unknown>) => unknown;
      getRecentComments?: (options: Record<string, unknown>) => Promise<
        Array<{
          avatar?: string;
          nick?: string;
          commentText?: string;
          relativeTime?: string;
          url?: string;
        }>
      >;
    };
  }
}

function isSafeUrl(value: unknown): boolean {
  if (typeof value !== "string" || !value) return false;
  return value.startsWith("https://") || value.startsWith("http://") || value.startsWith("/");
}

let twikooLoading: Promise<void> | null = null;

export function loadTwikooScript(scriptUrl: string): Promise<void> {
  if (window.twikoo) return Promise.resolve();
  if (twikooLoading) return twikooLoading;

  twikooLoading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = scriptUrl;
    script.defer = true;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      twikooLoading = null;
      reject(new Error("Failed to load Twikoo script"));
    };
    document.head.appendChild(script);
  });

  return twikooLoading;
}

export function buildRecentCommentNode(input: {
  avatar?: string;
  nick?: string;
  commentText?: string;
  relativeTime?: string;
  url?: string;
  fallbackAvatar: string;
  anonymousLabel?: string;
}): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "flex items-start gap-3 py-2.5 border-b border-[var(--aurora-border)] last:border-b-0";

  if (isSafeUrl(input.avatar) || isSafeUrl(input.fallbackAvatar)) {
    const img = document.createElement("img");
    const avatarUrl = typeof input.avatar === "string" && isSafeUrl(input.avatar) ? input.avatar : input.fallbackAvatar;
    img.src = avatarUrl;
    img.alt = "";
    img.width = 36;
    img.height = 36;
    img.loading = "lazy";
    img.className = "w-9 h-9 rounded-full object-cover shrink-0";
    li.appendChild(img);
  }

  const body = document.createElement("div");
  body.className = "min-w-0 flex-1 text-xs";

  const head = document.createElement("div");
  head.className = "flex items-center justify-between gap-2";
  const nick = document.createElement("strong");
  nick.className = "text-[var(--aurora-heading)] truncate";
  nick.textContent = (input.nick || input.anonymousLabel || "Guest").slice(0, 40);
  const time = document.createElement("span");
  time.className = "text-[var(--aurora-text-dim)] shrink-0";
  time.textContent = (input.relativeTime || "").slice(0, 24);
  head.append(nick, time);

  const text = document.createElement("p");
  text.className = "mt-1 mb-0 text-[var(--aurora-text-dim)] line-clamp-2 break-all";
  text.textContent = (input.commentText || "").slice(0, 120);

  body.append(head, text);
  li.appendChild(body);
  return li;
}

export function initComments(): void {
  const configEl = document.querySelector<HTMLScriptElement>("script[type='application/json'][data-aurora-twikoos]");
  if (!configEl) return;

  let config: { enabled?: boolean; envId?: string; scriptUrl?: string; recentLimit?: number };
  try {
    config = JSON.parse(configEl.textContent || "{}");
  } catch {
    return;
  }

  // SECURITY: accessToken / mailMd5 are intentionally never serialized or sent to the browser.
  if (!config.enabled || !config.envId || !config.scriptUrl) return;

  void loadTwikooScript(config.scriptUrl)
    .then(() => {
      const container = document.getElementById("twikoo-wrap");
      if (container && window.twikoo) {
        window.twikoo.init({ el: "#twikoo-wrap", envId: config.envId });
      }

      const list = document.getElementById("aurora-recent-comments");
      if (!list || !window.twikoo?.getRecentComments) return undefined;
      const pageSize = Math.max(1, Math.min(20, Number(config.recentLimit) || 5));
      return window.twikoo.getRecentComments({ envId: config.envId, pageSize, includeReply: false }).then((items) => {
        if (!Array.isArray(items)) return;
        list.replaceChildren();
        const fallback = list.dataset.fallbackAvatar || "/themes/theme-aurora/assets/img/logo.png";
        const anonymousLabel = list.dataset.anonymousLabel || "Guest";
        for (const item of items) {
          list.appendChild(buildRecentCommentNode({ ...item, fallbackAvatar: fallback, anonymousLabel }));
        }
      });
    })
    .catch((err) => {
      console.warn("[Aurora] Twikoo unavailable:", err instanceof Error ? err.message : String(err));
    });
}