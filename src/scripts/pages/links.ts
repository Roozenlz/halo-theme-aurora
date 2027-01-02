import "../../styles/pages/links.css";
import { initLinksPhysics, initLinkCards } from "../links-physics";
import { initCodeToolbar } from "../code-toolbar";
function bootLinks() {
  initLinksPhysics();
  initLinkCards();
  initCodeToolbar();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootLinks, { once: true });
else bootLinks();