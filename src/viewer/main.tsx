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
  // Read piece by piece: `new Response(unpacked)` would replace the browser's reason for a failure
  // with "Failed to fetch".
  const reader = unpacked.getReader();
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  const read = async (): Promise<void> => {
    const { done, value } = await reader.read();
    if (done) return;
    pieces.push(value);
    await read();
  };
  await read();
  const model: ChangeModel = JSON.parse(await new Blob(pieces).text());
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
    // Damaged data, or a browser without DecompressionStream.
    page.render(<LoadFailure error={error} />);
    throw error;
  }
}

void start();
