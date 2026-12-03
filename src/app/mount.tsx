import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AppUiProvider } from "@canva/app-ui-kit";
import { App } from "./app";
import { PiecoI18nProvider } from "./i18n";

/** Renders a surface into Canva's #root with Canva's UI and i18n providers. */
export function renderInCanva(node: ReactNode) {
  const container = document.getElementById("root") || document.body.appendChild(document.createElement("div"));
  createRoot(container).render(
    <PiecoI18nProvider>
      <AppUiProvider>{node}</AppUiProvider>
    </PiecoI18nProvider>,
  );
}

/** The design panel. */
export function mount() {
  renderInCanva(<App />);
}
