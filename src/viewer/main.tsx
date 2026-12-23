import { createRoot } from "react-dom/client";
import type { ChangeModel } from "../core/model/change-model.ts";
import { App } from "./app.tsx";
import { LoadFailure } from "./load-failure.tsx";
import "./fonts.css";
import "./palette.css";
import "./styles.css";

// The model is gzip in base64; the browser unpacks it without any request.
async function unpack(text: string): Promise<ChangeModel> {
  const bytes = Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
  const unpacked = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  const model: ChangeModel = await new Response(unpacked).json();
  return model;
}

async function start() {
  const element = document.getElementById("hawat-model");
  const root = document.getElementById("root");
  if (element === null || root === null) throw new Error("This isn't a Hawat review file");
  const page = createRoot(root);
  try {
    page.render(<App model={await unpack(element.textContent)} />);
  } catch (error) {
    // Damaged data, or a browser without DecompressionStream; the cause stays in the console.
    page.render(<LoadFailure />);
    throw error;
  }
}

void start();
