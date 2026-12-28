import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../index.css";
import { ResultPage } from "./ResultPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ResultPage />
  </StrictMode>,
);
