import React from "react";
import ReactDOM from "react-dom/client";
import { Tutorial } from "./Tutorial.tsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Tutorial />
  </React.StrictMode>,
);
