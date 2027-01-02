import "../../styles/pages/page_about.css";
import { initCodeToolbar } from "../code-toolbar";
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initCodeToolbar, { once: true });
else initCodeToolbar();