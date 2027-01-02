export function clampLightboxIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

export function initLightbox(): void {
  const enabledAttr = document.documentElement.getAttribute("data-enable-lightbox");
  if (enabledAttr === "false" || window.auroraConfig?.enableLightbox === false) return;

  const images = Array.from(document.querySelectorAll<HTMLImageElement>(".halo-content img, .post-content img")).filter(
    (img) => !img.closest("a") && !img.closest(".aurora-code-wrap"),
  );
  if (images.length === 0) return;

  let overlay: HTMLDivElement | null = null;
  let imgEl: HTMLImageElement | null = null;
  let counterEl: HTMLDivElement | null = null;
  let currentIndex = 0;

  const updateView = () => {
    if (!imgEl) return;
    const target = images[currentIndex];
    imgEl.src = target.currentSrc || target.src;
    imgEl.alt = target.alt || "";
    imgEl.classList.remove("is-zoomed");
    if (counterEl) {
      counterEl.textContent = `${currentIndex + 1} / ${images.length}`;
    }
  };

  const close = () => {
    if (!overlay) return;
    const el = overlay;
    overlay = null;
    imgEl = null;
    counterEl = null;
    el.classList.add("is-closing");
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onKeyDown);
    window.setTimeout(() => el.remove(), 280);
  };

  const step = (delta: number) => {
    if (images.length <= 1) return;
    currentIndex = clampLightboxIndex(currentIndex + delta, images.length);
    updateView();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") close();
    else if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else if ((event.key === "+" || event.key === "=") && imgEl) imgEl.classList.add("is-zoomed");
    else if (event.key === "-" && imgEl) imgEl.classList.remove("is-zoomed");
  };

  const open = (index: number) => {
    if (overlay) {
      overlay.remove();
      overlay = null;
    }
    currentIndex = clampLightboxIndex(index, images.length);
    overlay = document.createElement("div");
    overlay.className = "aurora-lightbox fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-4";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.addEventListener("click", close);

    imgEl = document.createElement("img");
    imgEl.className = "aurora-lightbox__img";
    imgEl.addEventListener("click", (e) => {
      e.stopPropagation();
      imgEl?.classList.toggle("is-zoomed");
    });
    overlay.appendChild(imgEl);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "aurora-lightbox__btn aurora-lightbox__close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      close();
    });
    overlay.appendChild(closeBtn);

    if (images.length > 1) {
      const prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "aurora-lightbox__btn aurora-lightbox__prev";
      prevBtn.setAttribute("aria-label", "Previous");
      prevBtn.textContent = "‹";
      prevBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        step(-1);
      });

      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "aurora-lightbox__btn aurora-lightbox__next";
      nextBtn.setAttribute("aria-label", "Next");
      nextBtn.textContent = "›";
      nextBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        step(1);
      });

      counterEl = document.createElement("div");
      counterEl.className = "aurora-lightbox__counter";

      overlay.appendChild(prevBtn);
      overlay.appendChild(nextBtn);
      overlay.appendChild(counterEl);
    }

    updateView();
    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
  };

  images.forEach((img, index) => {
    img.style.cursor = "zoom-in";
    img.addEventListener("click", () => {
      if (img.currentSrc || img.src) open(index);
    });
  });
}