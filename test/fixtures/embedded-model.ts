import { gunzipSync } from "node:zlib";
import type { ChangeModel } from "../../src/core/model/change-model.ts";

// The model a review file carries, unpacked.
export function embeddedModel(html: string): ChangeModel {
  const packed = /<script type="application\/gzip" id="hawat-model">(.*?)<\/script>/s.exec(
    html,
  )?.[1];
  if (packed === undefined) throw new Error("No model in the review file");
  const model: ChangeModel = JSON.parse(gunzipSync(Buffer.from(packed, "base64")).toString("utf8"));
  return model;
}
