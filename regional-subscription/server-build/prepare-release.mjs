import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const release = new URL("dist/release/", import.meta.url);
const verification = JSON.parse(await readFile(new URL("dist/verification.json", import.meta.url), "utf8"));
const worker = await readFile(new URL("dist/_worker.js", import.meta.url), "utf8");
assert(verification.passed, "Tests must pass before preparing a release");
assert.equal(createHash("sha256").update(worker).digest("hex"), verification.workerSHA256, "Worker changed after verification; rerun tests");
const files = [{ path: "_worker.js", content: worker }];
for (const name of ["build.mjs", "download-upstream.mjs", "routing-entry.mjs", "verify-server.mjs", "fixtures.mjs", "prepare-release.mjs", "DEPLOY.md", "package.json", "package-lock.json"]) {
  files.push({ path: `regional-subscription/server-build/${name}`, content: await readFile(new URL(name, import.meta.url), "utf8") });
}
for (const name of ["hk-video-jp-ai.js", ".gitignore"]) {
  files.push({ path: `regional-subscription/${name}`, content: await readFile(new URL(`../${name}`, import.meta.url), "utf8") });
}
files.push({ path: "regional-subscription/README.md", content: await readFile(new URL("DEPLOY.md", import.meta.url), "utf8") });
files.push({ path: "regional-subscription/verification.json", content: JSON.stringify(verification, null, 2) + "\n" });
for (const file of files) {
  const destination = new URL(file.path, release);
  await mkdir(new URL(".", destination), { recursive: true });
  await writeFile(destination, file.content);
}
// Explicit allowlist: no private/ data, local subscriptions, or client database.
await writeFile(new URL("dist/publish-files.json", import.meta.url), JSON.stringify(files));
console.log(JSON.stringify({ ready: true, files: files.map(({ path, content }) => ({ path, bytes: Buffer.byteLength(content) })), workerSHA256: verification.workerSHA256 }));
