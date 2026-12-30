# FlClash 香港视频、日本 AI 订阅

根目录 `_worker.js` 已包含分流功能。安卓和电脑使用同一条 Clash 订阅，就能获得两个地区的节点和规则，无需另装覆写脚本。

| 分组 | 默认选择 | 用途 |
| --- | --- | --- |
| 🤖 AI | 🇯🇵 自动 | OpenAI、ChatGPT、Claude、Gemini 等所列 AI 域名 |
| 🎬 视频 | 🇭🇰 自动 | YouTube、Netflix、Disney+、Viu 等所列视频域名 |

每个匹配的动态入口生成日本、香港各一个节点。20 个入口对应 40 个节点，名称为 `🇯🇵 AI 01`、`🇭🇰 视频 01` 等。订阅建议更新间隔为 3 小时，两个地区每 300 秒检测延迟。AI 组仅包含日本；视频组默认香港，可手动选择日本。完整订阅强制使用规则模式，原有通用规则排列在新增域名规则之后。

## Cloudflare Pages：GitHub 自动部署

1. 在 Pages 选择自己的仓库和生产分支。当前目标为 `lvery/edgetunnel`、`main`。
2. 框架预设选“无”，构建命令留空，构建输出目录填 `/`，根目录保持仓库根目录。仓库已有构建好的 `_worker.js`。
3. 保留现有的 `ADMIN` 密码、`UUID`、`KEY` 等变量，以及名称为 `KV` 的 KV 绑定。不要重置这些值，修改它们可能改变登录或订阅凭据。新项目需设置自己的 `ADMIN` 并绑定自己的 KV；迁移已有项目时沿用原来的变量和 KV 命名空间。
4. 等待部署成功，在后台登录后复制 Clash / Mihomo 格式订阅。
5. 可用 `REGIONAL_SUBSCRIPTION=off` 关闭本补丁；设置变量后重新部署，订阅恢复原始节点和规则。

后台沿用项目原有密码登录，订阅沿用原有令牌校验。FlClash 的订阅请求无需交互式网页登录。

首次部署并使用全新 KV 时，先在 `/admin` 完成以下配置再导入分流订阅：协议选择 VLESS，传输选择 WebSocket，入口端口指定为 443，在反代设置中将 PROXYIP 设为 `ProxyIP.JP.CMLiussss.net` 并保存。优选来源可以继续使用项目的动态来源。本补丁识别带日本或香港 PROXYIP 路径的 WS/TLS443 节点；其他节点保留原样，完全没有匹配节点时会返回 502。已有项目沿用原 KV 和这些设置即可。

如果你正在新建另一个 Pages 项目，新项目会有自己的域名；部署新仓库不会自动替换旧项目的 `pages.dev` 地址。请从新项目后台复制订阅链接。

官方参考：
- https://developers.cloudflare.com/pages/functions/advanced-mode/
- https://developers.cloudflare.com/pages/configuration/git-integration/
- https://developers.cloudflare.com/pages/functions/bindings/

## 安卓 FlClash 导入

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

`verification.json` 记录完整 Worker 在模拟 HTTP 和 KV 环境中的测试结果及被测试 Worker 的 SHA-256。测试覆盖节点生成、证书与 ECH 设置保留、动态入口变化、幂等性、有效令牌订阅、无效令牌阻断、后台密码登录、YAML 错误处理和关闭开关。测试不代表 Cloudflare 已上线，也不代表已在安卓实机导入。

上线后检查订阅响应头 `X-Regional-Subscription: hk-video-jp-ai-v1`，以及节点数量和四个分组。格式错误或没有匹配节点时返回 502，客户端应保留上次有效配置。

回退可设置 `REGIONAL_SUBSCRIPTION=off` 后重新部署，也可通过 Git revert 撤销补丁提交，或恢复上一个 Cloudflare 部署。部署有新源码时，应重新生成、测试 `_worker.js`，不要直接同步覆盖已修改文件。

节点标签表示配置的 PROXYIP 反代地区。PROXYIP 是连接失败后的反代机制，无法保证所有目的站始终从该地区出口，也不保证 AI 账号可用或流媒体地区解锁。实际播放、账号内会话和安卓网络连通性需在对应设备验证。
