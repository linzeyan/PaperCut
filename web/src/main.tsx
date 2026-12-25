import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { loadCore } from "./geometry/core";
import { detectLocale, translator } from "./i18n";
import "./styles.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);

loadCore().then(
  () =>
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    ),
  () => root.render(<p className="loadFailed">{translator(detectLocale())("app.loadFailed")}</p>),
);
