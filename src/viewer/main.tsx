import { createRoot } from "react-dom/client";
import type { ChangeModel } from "../core/model/change-model.ts";
import { App } from "./app.tsx";
import "./fonts.css";
import "./palette.css";
import "./styles.css";

const element = document.getElementById("hawat-model");
const root = document.getElementById("root");
if (element === null || root === null) throw new Error("This isn't a Hawat review file");
const model: ChangeModel = JSON.parse(element.textContent);
createRoot(root).render(<App model={model} />);
