// Documentation addresses and placeholder credentials; never contact these nodes.
export const testUUID = "00000000-0000-4000-8000-000000000001";
export function makeSubscription(count = 20) {
  const proxies = Array.from({ length: count }, (_, index) => ({
    name: `Entry ${index + 1}`, type: "vless", server: `192.0.2.${index + 1}`,
    port: 443, uuid: testUUID, network: "ws", tls: true, servername: "test.example",
    "skip-cert-verify": false, "client-fingerprint": "chrome",
    "ech-opts": { enable: true, query: "https://dns.alidns.com/dns-query" },
    "ws-opts": { path: "/proxyip=ProxyIP.JP.CMLiussss.net?ed=2560", headers: { Host: "test.example" } },
  }));
  return {
    mode: "global", proxies,
    "proxy-groups": [
      { name: "🚀 节点选择", type: "select", proxies: proxies.map(p => p.name) },
      { name: "🌍 国外媒体", type: "select", proxies: ["🚀 节点选择", "DIRECT"] },
    ],
    rules: ["DOMAIN-SUFFIX,example.cn,DIRECT", "MATCH,🚀 节点选择"],
    dns: { enable: true, nameserver: ["https://dns.alidns.com/dns-query"] },
  };
}
