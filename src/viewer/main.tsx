import { createRoot } from "react-dom/client";
import type { ChangeModel } from "../core/model/change-model.ts";
import { App } from "./app.tsx";
import "./fonts.css";
import "./palette.css";
import "./styles.css";

// The model is gzip in base64; the browser unpacks it without any request.
async function start() {
  const element = document.getElementById("hawat-model");
  const root = document.getElementById("root");
  if (element === null || root === null) throw new Error("This isn't a Hawat review file");
  const bytes = Uint8Array.from(atob(element.textContent), (character) => character.charCodeAt(0));
  const unpacked = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  const model: ChangeModel = await new Response(unpacked).json();
  createRoot(root).render(<App model={model} />);
}

void start();
