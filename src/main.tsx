import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import "@fontsource/michroma";
import App from "./App.tsx";
import "./index.css";

const rootEl = document.getElementById("root")!;
const prerenderedPath = rootEl.getAttribute("data-prerendered-path");
const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";

const app = (
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

if (rootEl.hasChildNodes() && prerenderedPath === currentPath) {
  hydrateRoot(rootEl, app);
} else {
  createRoot(rootEl).render(app);
}
