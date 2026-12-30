import { readFile, writeFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";

const directory = new URL("dist/", import.meta.url);
await mkdir(directory, { recursive: true });
const shared = await readFile(new URL("../hk-video-jp-ai.js", import.meta.url), "utf8");
await writeFile(new URL("shared-routing.mjs", directory), shared + "\nexport { main };\n");
await build({
  entryPoints: [new URL("routing-entry.mjs", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/, "")],
  outfile: new URL("routing-helper.js", directory).pathname.replace(/^\/(?=[A-Za-z]:)/, ""),
  bundle: true, format: "iife", globalName: "skyRegionalRouting",
  platform: "browser", target: "es2022", minify: true, legalComments: "inline",
});
const upstream = await readFile(new URL("../private/upstream-worker.js", import.meta.url), "utf8");
const upstreamBytes = Buffer.from(upstream);
const upstreamBlob = createHash("sha1").update(`blob ${upstreamBytes.length}\0`).update(upstreamBytes).digest("hex");
if (upstreamBlob !== "ee03ce6d38fe12537efc8c5a6f5213a2fa7a6ba6") throw new Error("Unexpected upstream revision; inspect and rebase the patch before building");
const helper = await readFile(new URL("routing-helper.js", directory), "utf8");
if (upstream.includes("skyRegionalRouting")) throw new Error("Upstream already patched; rebase the patch first");
const hook = "订阅内容 = Clash订阅配置文件热补丁(订阅内容, config_JSON);";
if (upstream.split(hook).length !== 2) throw new Error("Expected exactly one Clash hook");
const patch = [
  hook,
  "\n\t\t\t\t\t\t\t// Regional subscription: Android and desktop FlClash receive the same rules.",
  "\n\t\t\t\t\t\t\tif (env.REGIONAL_SUBSCRIPTION !== 'off') {",
  "\n\t\t\t\t\t\t\t\ttry {",
  "\n\t\t\t\t\t\t\t\t\t订阅内容 = skyRegionalRouting.transformClash(订阅内容);",
  "\n\t\t\t\t\t\t\t\t\tresponseHeaders['X-Regional-Subscription'] = 'hk-video-jp-ai-v3-domains';",
  "\n\t\t\t\t\t\t\t\t\tresponseHeaders['Profile-Update-Interval'] = '3';",
  "\n\t\t\t\t\t\t\t\t} catch (error) {",
  "\n\t\t\t\t\t\t\t\t\treturn new Response('Regional subscription could not be generated. Keep the previous profile and retry.', { status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });",
  "\n\t\t\t\t\t\t\t\t}",
  "\n\t\t\t\t\t\t\t}",
].join("");
const worker = upstream.replace(hook, patch) + "\n// Bundled yaml parser and shared regional routing. See regional-subscription/README.md.\n" + helper;
await writeFile(new URL("_worker.js", directory), worker);
await writeFile(new URL("patch-info.json", directory), JSON.stringify({ baseCommit: "fc736822f42c8fe3ce400ae6c638471fdcf459c6", workerBytes: Buffer.byteLength(worker), helperBytes: Buffer.byteLength(helper), gzipBytes: gzipSync(worker).length }));
console.log(JSON.stringify({ built: true, workerBytes: Buffer.byteLength(worker), helperBytes: Buffer.byteLength(helper), gzipBytes: gzipSync(worker).length }));
