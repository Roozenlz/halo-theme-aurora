import "../../styles/tailwind.css";
import "../../styles/main.css";
import "../../styles/pages/gateway.css";
import { initThemeMode, type ThemeModePreference } from "../theme-mode";

const rootMode = document.documentElement.getAttribute("data-color-scheme");
const pref: ThemeModePreference =
  rootMode === "dark" || rootMode === "light" || rootMode === "auto" ? rootMode : "auto";
initThemeMode(pref);