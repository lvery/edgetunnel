import { parseDocument, stringify } from "yaml";
import { main } from "./dist/shared-routing.mjs";

export function transformClash(text) {
  const document = parseDocument(text, { merge: true, uniqueKeys: true });
  if (document.errors.length) throw new Error("Invalid Clash YAML");
  const input = document.toJS({ maxAliasCount: 100 });
  if (!input || typeof input !== "object" || !Array.isArray(input.proxies) || !Array.isArray(input["proxy-groups"]) || !Array.isArray(input.rules)) {
    throw new Error("Incomplete Clash subscription");
  }
  const output = main(input);
  output.mode = "rule";
  return stringify(output, { lineWidth: 0, aliasDuplicateObjects: false });
}
