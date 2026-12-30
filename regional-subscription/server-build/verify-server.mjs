import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import vm from "node:vm";
import { createHash, webcrypto } from "node:crypto";
import { parse, stringify } from "yaml";
import { transformClash } from "./routing-entry.mjs";
import { makeSubscription, testUUID } from "./fixtures.mjs";

const source = makeSubscription();
const parsed = parse(transformClash(stringify(source)));
assert.equal(parsed.proxies.length,40);
assert.deepEqual(parse(transformClash(stringify(parsed))),parsed);
const desktopScript = await readFile(new URL("../hk-video-jp-ai.js",import.meta.url),"utf8");
const desktop = JSON.parse(JSON.stringify(vm.runInNewContext(desktopScript+"\nmain(input)",{input:structuredClone(source)})));
desktop.mode="rule";
assert.deepEqual(parsed,desktop);
assert.throws(()=>transformClash("proxies: ["));
assert.throws(()=>transformClash("proxies: []\nproxy-groups: []\nrules: []"));
const duplicateKeys = stringify(source)+"\nproxies: []\n";
assert.throws(()=>transformClash(duplicateKeys));
const aliasYaml = `proxies:\n  - &entry ${JSON.stringify(source.proxies[0])}\n  - *entry\nproxy-groups: []\nrules: []\n`;
assert.equal(parse(transformClash(aliasYaml)).proxies.length,2);
assert.equal(parsed.mode, "rule");
assert.equal(new Set(parsed.proxies.map(p=>p.name)).size, 40);
const allowed = new Set(["DIRECT", "REJECT", ...parsed.proxies.map(p=>p.name), ...parsed["proxy-groups"].map(g=>g.name)]);
for (const group of parsed["proxy-groups"]) for (const name of group.proxies || []) assert(allowed.has(name), `Missing group reference: ${name}`);
assert(parsed["proxy-groups"].find(g=>g.name==="🤖 AI").proxies.every(name=>name.startsWith("🇯🇵")));
assert.equal(parsed["proxy-groups"].find(g=>g.name==="🎬 视频").proxies[0], "🇭🇰 自动");
for (const node of parsed.proxies) {
  const before = source.proxies.find(p=>p.server===node.server);
  assert(before, "Do not invent entry servers");
  const expected = structuredClone(before);
  expected.name = node.name;
  expected["ws-opts"].path = `/proxyip=ProxyIP.${node.name.startsWith("🇯🇵") ? "JP" : "HK"}.CMLiussss.net?ed=2560`;
  assert.deepEqual(node, expected, "Only name and regional fallback path may change");
}
assert.deepEqual(parsed.rules.slice(-source.rules.length), source.rules);
assert(parsed.rules.includes("DOMAIN-SUFFIX,googlevideo.com,🎬 视频"));
const rotated = makeSubscription();
rotated.proxies[0].server = "198.51.100.42";
assert.equal(parse(transformClash(stringify(rotated))).proxies.filter(p=>p.server==="198.51.100.42").length, 2);
const mixed = makeSubscription();
mixed.proxies.push({name:"Other",type:"http",server:"other.example",port:8080});
assert.deepEqual(parse(transformClash(stringify(mixed))).proxies.find(p=>p.name==="Other"), mixed.proxies.at(-1));
// The live subscription uses the generic pool and several Cloudflare TLS ports.
const generic = makeSubscription(35);
for (const [index,node] of generic.proxies.entries()) {
  node.port = index < 25 ? 443 : index < 33 ? 8443 : 2053;
  node["ws-opts"].path = "/proxyip=ProxyIP.CMLiussss.net?ed=2560";
}
const genericOutput = parse(transformClash(stringify(generic)));
assert.equal(genericOutput.proxies.length, 70);
for (const region of ["🇯🇵","🇭🇰"]) {
  const nodes = genericOutput.proxies.filter(p=>p.name.startsWith(region));
  assert.equal(nodes.length,35);
  assert.deepEqual(nodes.map(p=>p.port), generic.proxies.map(p=>p.port));
}
assert.deepEqual(parse(transformClash(stringify(genericOutput))), genericOutput);
const unrelated = makeSubscription(2);
unrelated.proxies[1]["ws-opts"].path = "/proxyip=ProxyIP.CMLiussss.net.unrelated.example";
const unrelatedOutput = parse(transformClash(stringify(unrelated)));
assert.deepEqual(unrelatedOutput.proxies.find(p=>p.name===unrelated.proxies[1].name), unrelated.proxies[1]);

const upstream = await readFile(new URL("../private/upstream-worker.js",import.meta.url),"utf8");
const worker = await readFile(new URL("dist/_worker.js",import.meta.url),"utf8");
const marker = "\n// Bundled yaml parser and shared regional routing. See regional-subscription/README.md.\n";
const patchedBody = worker.slice(0,worker.indexOf(marker));
const restored = patchedBody.replace(/\n\t{7}\/\/ Regional subscription:[\s\S]*?(?=\n\t{7}responseHeaders\["content-type"\])/,"");
assert.equal(restored,upstream,"Only the Clash output hook and bundled helper may change");

const fixture=structuredClone(source);
// The saved subscription already passed through the upstream hot patch.
// A converter response has no generated DNS policies or ECH overrides yet.
delete fixture.dns;
for(const node of fixture.proxies) {
  delete node["ech-opts"];
  node.uuid="00000000-0000-4000-8000-000000000000";
  node.servername="example.com";
  node["ws-opts"].headers.Host="example.com";
}
let conversionCount=0;
let conversionBad=false;
let diagnostic;
const context=vm.createContext({
  onRoutingError(error,text){
    diagnostic={error:String(error.message)};
    try { const value=parse(text); diagnostic.nodes=value?.proxies?.slice(0,2).map(p=>({name:p.name,type:p.type,network:p.network,path:p["ws-opts"]?.path})); diagnostic.keys=Object.keys(value||{}); } catch(parseError) { diagnostic.parseError=parseError.message; }
  },
  Request,Response,Headers,URL,URLSearchParams,TextEncoder,TextDecoder,Buffer,performance,AbortSignal,structuredClone,
  atob,btoa,crypto:{
    getRandomValues:(value)=>webcrypto.getRandomValues(value),
    subtle:{digest:async(name,data)=>{
      if(String(name).toUpperCase()!=="MD5") return webcrypto.subtle.digest(name,data);
      const hash=createHash("md5").update(Buffer.from(data)).digest();
      return hash.buffer.slice(hash.byteOffset,hash.byteOffset+hash.byteLength);
    }},
  },ReadableStream,WritableStream,TransformStream,
  setTimeout,clearTimeout,console:{log(){},error(){},warn(){}},
  fetch:async(url)=>{
    const target=new URL(typeof url==="string"?url:url.url);
    if(target.pathname==="/sub" && target.searchParams.has("config")) {
      conversionCount++;
      return new Response(conversionBad?"proxies: [":stringify(fixture));
    }
    throw new Error("Unexpected upstream dependency in test");
  },
});
const instrument="\nconst savedTransform=skyRegionalRouting.transformClash; skyRegionalRouting={transformClash(text){try{return savedTransform(text)}catch(error){onRoutingError(error,text);throw error}}}; export { MD5MD5, 读取config_JSON };";
const module = new vm.SourceTextModule(worker+instrument,{context});
await module.link(()=>{throw new Error("Unexpected static import");});
await module.evaluate();
const waiters=[];
const kv = new Map();
const env={UUID:testUUID,ADMIN:"test-only-not-a-password",OFF_LOG:"true",KV:{
  async get(key){return kv.get(key) ?? null;},
  async put(key,value){kv.set(key,value);},
}};
const config=await module.namespace.读取config_JSON(env,"test.example",testUUID,"FlClash");
config.ECH=true;
config.反代.PROXYIP="ProxyIP.JP.CMLiussss.net";
config.订阅转换配置.SUBAPI="https://converter.example";
kv.set("config.json",JSON.stringify(config));
const token=await module.namespace.MD5MD5(config.HOST+config.UUID);
const makeRequest=(target="clash",provided=token)=>{
  const r=new Request("https://test.example/sub?target="+target+"&token="+provided,{headers:{"User-Agent":"FlClash"}});
  r.cf={colo:"HKG",asn:9808,country:"CN"};
  return r;
};
const ctx={waitUntil(p){waiters.push(Promise.resolve(p).catch(()=>{}));}};
const response=await module.namespace.default.fetch(makeRequest(),env,ctx);
if(response.status!==200) console.log(JSON.stringify({diagnostic}));
assert.equal(response.status,200);
assert.equal(response.headers.get("X-Regional-Subscription"),"hk-video-jp-ai-v3-domains");
assert.equal(response.headers.get("Profile-Update-Interval"),"3");
const generated=parse(await response.text());
assert.equal(generated.proxies.length,40);
assert(generated.proxies.every(p=>p.uuid===config.UUID));
assert(generated.proxies.every(p=>p.tls && p["skip-cert-verify"]===false && p["ech-opts"]?.enable));
assert.equal(response.headers.get("Cache-Control"),"no-store");
assert(generated.rules.includes("DOMAIN-SUFFIX,openai.com,🤖 AI"));
const calls=conversionCount;
await module.namespace.default.fetch(makeRequest("clash","invalid"),env,ctx);
assert.equal(conversionCount,calls,"Unauthenticated requests must never reach subscription generation");
await module.namespace.default.fetch(makeRequest("clash",""),env,ctx);
assert.equal(conversionCount,calls,"Missing tokens must never reach subscription generation");
const adminRequest=new Request("https://test.example/admin/config.json",{headers:{"User-Agent":"FlClash"}});
adminRequest.cf={colo:"HKG",asn:9808,country:"CN"};
const adminResponse=await module.namespace.default.fetch(adminRequest,env,ctx);
assert.equal(adminResponse.status,302);
assert.equal(adminResponse.headers.get("Location"),"/login");
const loginRequest=new Request("https://test.example/login",{method:"POST",headers:{"User-Agent":"FlClash"},body:new URLSearchParams({password:env.ADMIN})});
loginRequest.cf=adminRequest.cf;
const loginResponse=await module.namespace.default.fetch(loginRequest,env,ctx);
assert.equal(loginResponse.status,200);
assert.deepEqual(await loginResponse.json(),{success:true});
assert(loginResponse.headers.get("Set-Cookie").includes("HttpOnly; Secure; SameSite=Lax"));
adminRequest.headers.set("Cookie",loginResponse.headers.get("Set-Cookie").split(";")[0]);
const authenticatedAdmin=await module.namespace.default.fetch(adminRequest,env,ctx);
assert.equal(authenticatedAdmin.status,200);
assert.equal((await authenticatedAdmin.json()).UUID,testUUID);
const bypass=await module.namespace.default.fetch(makeRequest(),{...env,REGIONAL_SUBSCRIPTION:"off"},ctx);
assert.equal(bypass.status,200);
assert.equal(bypass.headers.get("X-Regional-Subscription"),null);
assert.equal(parse(await bypass.text()).proxies.length,20);
conversionBad=true;
const bad=await module.namespace.default.fetch(makeRequest(),env,ctx);
assert.equal(bad.status,502);
assert(!(await bad.text()).includes(config.UUID));
await Promise.all(waiters);
const report={passed:true,nodeCount:generated.proxies.length,checks:["fullWorkerSyntax","sameAsDesktop","idempotent","TLSAndECHPreserved","validGroupReferences","AIStaysJapan","videoDefaultsHongKong","dynamicRefresh","unrelatedNodesPreserved","malformedYAMLRejected","duplicateKeysRejected","YAMLAliasesSupported","onlyClashOutputChanged","authenticatedHTTPRoute","UUIDPreserved","unauthenticatedGenerationBlocked","adminRequiresLogin","passwordLoginWorks","threeHourHeader","rollbackSwitch","generationFailureReturns502"],limitations:["Mocked HTTP dependencies; live Cloudflare deployment and Android import require separate verification"]};
report.workerSHA256=createHash("sha256").update(worker).digest("hex");
report.checks.push("genericProxyIPPool","allCloudflareTLSPortsPreserved","genericPoolIdempotent","unrelatedPoolUnchanged");
await writeFile(new URL("dist/verification.json",import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
