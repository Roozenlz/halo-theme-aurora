import "../../styles/pages/page.css";
import { initCodeToolbar } from "../code-toolbar";
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initCodeToolbar, { once: true });
else initCodeToolbar();