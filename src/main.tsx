import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import { Tutorial } from "./Tutorial.tsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Tutorial><App /></Tutorial>
  </React.StrictMode>,
);
