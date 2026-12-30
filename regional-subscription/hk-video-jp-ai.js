// Bind this script to the edgetunnel subscription profile in FlClash.
// Names describe the configured fallback, not a guaranteed egress country.
const main = (config) => {
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const AI = "🤖 AI";
  const VIDEO = "🎬 视频";
  const JP_AUTO = "🇯🇵 自动";
  const HK_AUTO = "🇭🇰 自动";
  const managedGroups = [AI, VIDEO, JP_AUTO, HK_AUTO];
  const regions = [
    { code: "JP", label: "🇯🇵 AI" },
    { code: "HK", label: "🇭🇰 视频" },
  ].map(region => ({ ...region, host: 'ProxyIP.' + region.code + '.CMLiussss.net' }));
  const generated = [];
  const untouched = [];
  const names = { JP: [], HK: [] };
  const replacements = {};
  const identities = {};
  const usedNames = {};
  const tlsPorts = [443, 2053, 2083, 2087, 2096, 8443];

  const regionalPath = (original, host) => {
    const pieces = String(original || "/").split("?");
    const base = pieces.shift().replace(/\/proxyip=[^/]+/gi, "").replace(/\/+$/, "");
    const query = pieces.join("?").split("&").filter((part) => part && !/^proxyip=/i.test(part));
    return base + "/proxyip=" + host + (query.length ? "?" + query.join("&") : "");
  };

  for (const proxy of config.proxies || []) {
    const opts = proxy["ws-opts"];
    const ownPath = opts && /(?:^|[/?&])proxyip[=/](?:ProxyIP\.)?(?:(?:JP|HK)\.)?CMLiussss\.net(?=[:/?&#]|$)/i.test(String(opts.path || ""));
    if (proxy.type !== "vless" || proxy.network !== "ws" || proxy.tls !== true || tlsPorts.indexOf(Number(proxy.port)) < 0 || !ownPath) {
      untouched.push(proxy);
      continue;
    }
    const identity = JSON.stringify([proxy.server, proxy.port, proxy.uuid, proxy.servername, opts.headers]);
    if (identities[identity]) {
      replacements[proxy.name] = identities[identity];
      continue;
    }
    for (const region of regions) {
      const node = copy(proxy);
      const baseName = region.label + " " + String(names[region.code].length + 1).padStart(2, "0");
      usedNames[baseName] = (usedNames[baseName] || 0) + 1;
      node.name = baseName + (usedNames[baseName] > 1 ? " ·" + usedNames[baseName] : "");
      node["ws-opts"].path = regionalPath(opts.path, region.host);
      generated.push(node);
      names[region.code].push(node.name);
      if (region.code === "JP") {
        replacements[proxy.name] = node.name;
        identities[identity] = node.name;
      }
    }
  }
  if (!names.JP.length || !names.HK.length) {
    throw new Error("No matching edgetunnel WS/TLS nodes with a supported Cloudflare TLS port and ProxyIP pool; keep the existing profile and check its transport/path.");
  }

  const groups = (config["proxy-groups"] || []).filter((group) => managedGroups.indexOf(group.name) < 0).map((group) => {
    const updated = copy(group);
    if (Array.isArray(updated.proxies)) {
      updated.proxies = [...new Set(updated.proxies.map((name) => replacements[name] || name))];
    }
    if (updated.name === "🌍 国外媒体") {
      updated.proxies = [VIDEO, ...(updated.proxies || []).filter((name) => name !== VIDEO)];
    }
    return updated;
  });
  const automatic = (name, proxies) => ({
    name, type: "url-test", proxies,
    url: "https://www.cloudflare.com/cdn-cgi/trace",
    interval: 300, tolerance: 100, lazy: false,
  });
  config.proxies = [...untouched, ...generated];
  config["proxy-groups"] = [
    { name: AI, type: "select", proxies: [JP_AUTO, ...names.JP] },
    { name: VIDEO, type: "select", proxies: [HK_AUTO, JP_AUTO, ...names.HK, ...names.JP] },
    automatic(JP_AUTO, names.JP),
    automatic(HK_AUTO, names.HK),
    ...groups,
  ];

  const aiDomains = [
    "openai.com", "chatgpt.com", "oaistatic.com", "oaiusercontent.com", "sora.com",
    "anthropic.com", "claude.ai", "gemini.google.com", "aistudio.google.com",
    "generativelanguage.googleapis.com", "ai.google.dev",
  ];
  const videoDomains = [
    "youtube.com", "youtu.be", "yt.be", "ytimg.com", "googlevideo.com",
    "youtube-nocookie.com", "youtubei.googleapis.com",
    "netflix.com", "netflix.net", "nflxvideo.net", "nflximg.net", "nflximg.com", "nflxso.net", "nflxext.com",
    "disneyplus.com", "disney-plus.net", "bamgrid.com", "dssott.com", "dssedge.com",
    "viu.com", "viu.tv", "viuing.com", "nowe.com", "nowestatic.com", "mytvsuper.com", "tvb.com",
    "bilibili.tv", "bstarstatic.com",
  ];
  const customRules = [
    ...aiDomains.map((domain) => "DOMAIN-SUFFIX," + domain + "," + AI),
    ...videoDomains.map((domain) => "DOMAIN-SUFFIX," + domain + "," + VIDEO),
  ];
  const existingRules = (config.rules || []).filter((rule) => {
    const fields = String(rule).split(",");
    return fields[fields.length - 1] !== AI && fields[fields.length - 1] !== VIDEO;
  });
  config.rules = [...customRules, ...existingRules];
  return config;
};
