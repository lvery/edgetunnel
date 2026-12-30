# FlClash 香港视频、日本 AI 订阅

根目录 `_worker.js` 包含 v3 地区域名分流功能。安卓和电脑沿用同一条 Clash 订阅地址，定时更新后获得香港视频、日本 AI 分组，无需导入 IP 文件或添加 IP 清单。

| 分组 | 默认选择 | 用途 |
| --- | --- | --- |
| 🤖 AI | 🇯🇵 自动 | OpenAI、ChatGPT、Claude、Gemini 等所列 AI 域名 |
| 🎬 视频 | 🇭🇰 自动 | YouTube、Netflix、Disney+、Viu 等所列视频域名 |

每次有效的 Clash 订阅请求都基于原有动态优选入口，分别生成日本、香港两组节点。入口 IP、端口、身份凭据、TLS 主机名、Host、证书校验和 ECH 设置保持原样，节点分别使用 `/proxyip=ProxyIP.JP.CMLiussss.net` 和 `/proxyip=ProxyIP.HK.CMLiussss.net` 路径。反代地址由原项目按地区域名解析，变化随其 DNS/连接缓存更新；订阅中不写固定的反代 IP。代码不依赖本机后台进程、静态 IP 文件或 GitHub 定时任务。

订阅响应建议客户端每 3 小时更新；具体是否按该周期执行取决于 FlClash 自身设置。入口来源更新后，下一次订阅刷新会同步生成两个地区的新节点，20 个入口对应 40 个节点。两个地区分组每 300 秒检测延迟并自动选择响应节点。AI 组仅包含日本；视频组默认香港，可手动选择日本。分组测速用于选择可响应节点，不能验证目的站的出口地区或地区解锁。

转换保留现有订阅中的身份凭据、TLS 主机名、Host、证书校验和 ECH 设置。与本补丁无关的节点仍保留。完整订阅使用规则模式，原有通用规则排列在新增域名规则之后。

## Cloudflare Pages：GitHub 自动部署

1. 在 Pages 选择自己的仓库和生产分支。当前目标为 `lvery/edgetunnel`、`main`。
2. 框架预设选“无”，构建命令留空，构建输出目录填 `/`，根目录保持仓库根目录。仓库已有构建好的 `_worker.js`。
3. 保留现有的 `ADMIN` 密码、`UUID`、`KEY` 等变量，以及名称为 `KV` 的 KV 绑定。不要重置这些值，修改它们可能改变登录或订阅凭据。新项目需设置自己的 `ADMIN` 并绑定自己的 KV；迁移已有项目时沿用原来的变量和 KV 命名空间。
4. 等待部署成功，在后台登录后复制 Clash / Mihomo 格式订阅。
5. 可用 `REGIONAL_SUBSCRIPTION=off` 关闭本补丁；设置变量后重新部署，订阅恢复原始节点和规则。

后台沿用项目原有密码登录，订阅沿用原有令牌校验。FlClash 的订阅请求无需交互式网页登录。

首次部署并使用全新 KV 时，先在 `/admin` 选择 VLESS、WebSocket，在反代设置中将 PROXYIP 设为通用池 `ProxyIP.CMLiussss.net` 或日本/香港池后保存。优选来源继续使用项目原有的动态来源。补丁识别这三个地址池的 WS/TLS 节点，保留 443、2053、2083、2087、2096、8443 等 Cloudflare HTTPS 入口端口。原订阅没有匹配节点或 YAML 无效时返回 502，避免把缺少地区分组的内容当作正常订阅下发。

如果你正在新建另一个 Pages 项目，新项目会有自己的域名；部署新仓库不会自动替换旧项目的 `pages.dev` 地址。请从新项目后台复制订阅链接。

官方参考：
- https://developers.cloudflare.com/pages/functions/advanced-mode/
- https://developers.cloudflare.com/pages/configuration/git-integration/
- https://developers.cloudflare.com/pages/functions/bindings/

## 已有 FlClash 自动更新

已经使用此站点 Clash/Mihomo 订阅时，保持原订阅地址和客户端自动更新设置。服务器部署 v3 后，等待原订阅的下一次自动更新即可；也可在原配置上点一次更新。无需新增配置或导入 IP 清单。确认出现 `🤖 AI`、`🎬 视频`、`🇯🇵 自动`、`🇭🇰 自动` 四个分组，并使用规则模式。

服务端已包含完整分流规则；电脑此前若绑定过旧版 `hk-video-jp-ai.js` 覆写，可取消旧脚本绑定以统一电脑和手机的分组显示。

## 新设备首次添加订阅

1. 从自己的后台复制 Clash / Mihomo 订阅完整链接，包含原有令牌。不要把管理密码填在订阅链接中。
2. FlClash → 配置 → 添加 → URL，粘贴链接并保存，然后更新并启用配置。不同版本的按钮名称可能略有差异。
3. 如果现有链接已带 `target=clash`，直接使用；未带格式参数时，可在 URL 查询参数中增加 `target=clash`（已有 `?` 时用 `&target=clash`）。
4. 确认出现 `🤖 AI`、`🎬 视频`、`🇯🇵 自动`、`🇭🇰 自动` 四个分组，并使用规则模式。已有旧覆写脚本的电脑可取消绑定该脚本后刷新订阅。

## 源码与复现

补丁基于上游提交 `fc736822f42c8fe3ce400ae6c638471fdcf459c6`。上游未压缩 Git blob 为 `ee03ce6d38fe12537efc8c5a6f5213a2fa7a6ba6`，下载和构建都会检查其一致性。测试数据使用示例域名、文档 IP 和占位凭据，不需要读取本机客户端文件。

在 Node.js 22 或更新版本运行：

```sh
cd regional-subscription/server-build
npm ci
node download-upstream.mjs
npm run build
npm test
```

测试通过后，将 `dist/_worker.js` 复制到仓库根目录 `_worker.js` 再提交。原工程受根目录 LICENSE 中的 GPL-2.0 约束；打包的 YAML 解析器保留 MIT 许可注释。

`hk-video-jp-ai.js` 是电脑覆写与服务端共用的转换逻辑。`server-build/routing-entry.mjs` 负责读取和写出 YAML；`server-build/build.mjs` 只在 Clash 输出热补丁后插入转换调用，并在文件末尾附加解析器与转换逻辑。原后台、鉴权和代理处理代码保留。

## 验证范围和回退

`verification.json` 记录完整 Worker 在模拟 HTTP 和 KV 环境中的测试结果及被测试 Worker 的 SHA-256。测试覆盖动态入口更新、多种 Cloudflare TLS 端口、地区域名路径、证书与 ECH 保留、幂等性、订阅令牌校验、后台密码登录、YAML 错误处理和关闭开关。测试不代表 Cloudflare 已上线，也不代表已在安卓实机验证。

上线后检查订阅响应头 `X-Regional-Subscription: hk-video-jp-ai-v3-domains`，以及两个地区的动态入口节点、对应的 JP/HK 地区域名反代路径和四个分组。生成失败时返回 502，客户端应保留上次有效配置。

回退可设置 `REGIONAL_SUBSCRIPTION=off` 后重新部署，也可通过 Git revert 撤销补丁提交，或恢复上一个 Cloudflare 部署。部署有新源码时，应重新生成、测试 `_worker.js`，不要直接同步覆盖已修改文件。

节点标签表示配置的 PROXYIP 反代地区。PROXYIP 是连接失败后的反代机制，无法保证所有目的站始终从该地区出口，也不保证 AI 账号可用或流媒体地区解锁。实际播放、账号内会话和安卓网络连通性需在对应设备验证。
