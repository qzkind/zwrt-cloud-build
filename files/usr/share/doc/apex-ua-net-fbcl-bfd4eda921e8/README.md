# Apex OpenWrt 使用说明

这是路由器的 LuCI 插件。安装后从浏览器进入路由器管理页面操作。

正式安装包默认不显示日志入口。新的已验证签名 OSS 中设置
`features.diagnostic_logging_enabled=true` 后动态显示查看和下载入口，
仅在内存保留最多 512 条脱敏诊断；每次成功验证授予 15 分钟，关闭或过期清空。
临时内部包仍可显式设置 `OPENWRT_DIAGNOSTICS=true` 手动排查；安装包修订来自构建版本。
启动时会核对客户端实际创建的必要监听接口，端口被占用时停止并清理，不显示假成功。

## 选择安装包

Bot 默认仅交付 x86_64 的两个原生包：24.10 系列 IPK 和 25.12 系列 APK。
例如 `qytapp-openwrt-speed-24.10-7.1.3-1791820000.ipk`，
或 `qytapp-openwrt-speed-25.12-7.1.3-1791820000.apk`。
以下其他架构和便携安装说明仅适用于开发者手动生成的对应包；
手动需要 tar.gz 时设置 `OPENWRT_PORTABLE_PACKAGES=true`。

在路由器终端执行 `uname -m`，按输出选择：

| 输出 | 包名中的架构 |
| --- | --- |
| x86_64 | amd64 |
| aarch64 | arm64 |
| armv7l / armv8l | armv7 |

首版暂不支持 MIPS、ARMv5。型号相同也可能使用不同固件或软件包架构，
不能强制安装架构不匹配的 IPK/APK。官方 SDK 原生包对应 OpenWrt 24.10.0
和 25.12.0 的指定目标；其他兼容架构可使用 tar.gz 通用安装包。

原生 IPK 可以通过 LuCI 上传安装，或执行 `opkg install /tmp/对应文件.ipk`。
SDK 生成的独立 APK 未签名，不是 OpenWrt 官方软件源中的包。确认文件来自
本站打包产物后，可执行 `apk add --allow-untrusted /tmp/对应文件.apk`，此参数
仅用于这次本地安装，不修改系统软件源的验证设置。不接受本地未签名 APK
时，可以使用通用 tar.gz 安装方式。

## 通用包安装

1. 安装路由器自己的固件软件源中的依赖：ca-bundle、ip-full、luci-base、
   luci-compat。需要 HTTPS 后台时另装 luci-ssl。透明代理另外需要 fw4、nftables、kmod-nft-tproxy、kmod-nft-nat。
   不要使用其他固件的内核模块。
2. 上传匹配架构的 tar.gz 到路由器 `/tmp`，解压后进入包含 `install.sh` 的目录。
3. 用 root 执行 `sh install.sh`。脚本会检查架构、可执行性、依赖、存储和内存。
4. 用 HTTP 或 HTTPS 打开 LuCI → 服务 → 本站客户端，输入本站账号和密码登录。
   登录只获取账户信息；点击“开启代理”后才下载和加载订阅。
5. 在节点分组中切换节点；“更新订阅”会先获取新 Token，再下载一次订阅。
   自动选择、故障转移分组由内核选路，固定线路请使用手动选择分组。

旧防火墙可以执行 `APEX_MIXED_ONLY=1 sh install.sh`，安装为显式代理模式。
这种模式需要设备手动设置代理，不能自动代理整个局域网。

后台服务开机启动，代理默认停止。账号密码、登录 Token 和节点只在内存中使用，
不写入 UCI 或浏览器存储。停止代理保留本次登录，退出登录清空会话；
路由器重启、服务重启或升级后必须重新登录。
旧版本曾保存的账号字段会在升级时删除，但无法保证擦除历史闪存、备份中的旧副本。
内存 128 MB 是暂定最低安装门槛，较多节点建议 512 MB 以上；这不代表实机性能认证。

## 登录前的后台连接检查

LuCI 后台支持 HTTP 和 HTTPS，不强制跳转或要求安装 luci-ssl。
HTTP 不加密浏览器到路由器的通信；路由器访问 API、OSS 和订阅服务器仍要求 HTTPS，
并保留证书校验及已配置的 mTLS。状态查询失败会显示具体原因，区分后台登录失效、
安全校验拒绝、本地控制服务未就绪、网络不可达和接口响应异常；连接恢复后清除
旧的状态查询错误。状态查询错误不表示本站账号密码错误，也不能据此认定存在磁盘 swap。

LuCI 转发已验证的后端 JSON 时保留原文，防止空节点数组 `[]` 被 Lua 重新编码为 `{}`。
页面也兼容旧版转发返回的空对象。升级时更新脚本版本参数，避免浏览器沿用旧缓存。
在带 `luci.jsonc` 的 OpenWrt 上可运行无凭据、无真实连接的转发回归测试：

```sh
lua openwrt/tests/test_luci_bridge.lua /usr/lib/lua/luci/controller/apex_ua_net_fbcl_bfd4eda921e8.lua
```

## 线路诊断

控制台「节点选择」下方的「线路诊断」对当前分组选中的节点做分步测速：入口解析、端口、握手、访问测试，入口同时有 IPv4 和 IPv6 时分开测；失败时再对照同组其他节点、直连大网站和连测 3 次。结论代码和报告格式与 App 相同，报告不含节点名称、地址或协议，可直接发给客服。说明见 `docs/network-diagnostics.md`。

```sh
node openwrt/tests/test_line_diagnosis_ui.js
```

如果提示本地服务未就绪，在路由器终端检查：

```sh
test -S /tmp/apex-ua-net-fbcl-bfd4eda921e8/control.sock && echo 'control socket present'
cat /proc/swaps
logread -e apex_ua_net_fbcl_bfd4eda921e8 | tail -n 20
```

`secure router dashboard ready; login required` 表示后台已开始监听。出现内存保护
错误时按实际日志检查磁盘 swap 或运行目录；不要关闭安全检查来绕过故障。

## 功能与限制

- APXS v2：AES-256-GCM + Ed25519；内存解密和加载，不保存明文订阅或节点缓存。
- 使用签名 OSS 中的 API/订阅域名与路径映射；映射未填写项使用默认路径。
- OSS 请求规则和安卓相同：先试 OSS 下发并保存的 `oss_urls`，再试打包内置地址，
  各最多 3 轮、每轮隔 1 秒。路由器上只保存这份加密的地址列表
  （`/etc/apex_ua_net_fbcl_bfd4eda921e8/oss-addresses.v1`，品牌包改为各自目录），不保存 OSS 配置。
  详见 `docs/oss-requests.md`。
- 使用本站打包配置中开启的独立 API、订阅、OSS 和 DoH 客户端证书。
  服务器仍须配置并强制验证客户端证书。
- fw4 模式支持 IPv4 局域网透明代理及 DNS 劫持。
- 新首页提供连接控制、账户套餐与流量、节点选择/测速、规则/全局/直连模式、
  官网入口和核心版本。宽屏双列、小屏单列，支持系统浅深色与手动切换。
- 页面只返回节点名称、延迟和选择状态，不返回地址、UUID、密码或完整订阅；
  不提供任意订阅链接输入、账户或节点缓存。临时诊断仅导出下文列出的脱敏信息。
- 运行目录必须是 tmpfs；关闭核心转储并拒绝磁盘 swap、带磁盘回写的 zram。
  普通无磁盘回写的 zram 可以使用。更改 swap 后会检测并停止代理和登录会话。
- 暂不支持 IPv6 透明代理、fw3 透明代理、外部节点 provider 和路径加密中间件。
- 路由器版提供代理、节点选择和订阅更新；桌面/手机端的商城等界面未移植。
- 不支持网页上传或在线下载通用内核：本站安全补丁、密钥及证书必须随专用包更新。
  独立规则库更新按钮和额外 TUN/混合运行模式暂未实现。

“不主动落盘”不等于内存永不出现明文：内核连接时必须使用解密后的节点。
本机 root、内核级访问或完整设备备份仍可能提取运行数据和内置客户端密钥。

交叉编译和安装包测试不能证明所有路由器都能正常运行。首次使用应先测试
启动、节点连接、DNS、停止服务后的网络恢复，以及重启后的运行情况。
详细安全和构建说明见 [SECURE-OPENWRT.md](SECURE-OPENWRT.md)。

## 临时诊断订阅或启动失败

新版页面底部提供折叠的“临时诊断日志”，无需退出账户或停止正在运行的代理。

1. 在 Bot 功能开关开启诊断日志，生成并更新签名 OSS；客户端刷新 OSS 后显示入口。首次需安装支持此功能的新版。
2. 展开“临时诊断日志”。内部诊断包另可手动点击“开启诊断（15 分钟）”。
3. 重新登录或点击“开启代理”，等待出现错误。不要反复连续刷新，以免替换一次性订阅令牌。
4. 回到诊断区，点击“下载诊断日志”，保存并提供 `openwrt-diagnostics-*.txt`。
5. 在 OSS 关闭日志并刷新客户端；内部包亦可点击“关闭并清空”。授权过期、退出登录或服务重启后自动清空。

日志默认关闭，最多保留 512 条事件，仅存在路由器进程内存。下载由用户主动触发，
保存的是脱敏文本。它记录 OSS 验签、订阅元数据、下载、APXS 验证、配置校验、
内核加载、防火墙、节点查询，以及 DNS / TCP / TLS、HTTP 请求发送、首响应字节、HTTP 状态和耗时；
使用“时间 + INFO / WARN / ERROR + 中文消息”的日志格式，不再导出阶段表格。
内核控制接口、HTTP / SOCKS、透明代理及 DNS 监听的启动错误也会进入临时日志，
同时记录后台任务编号、节点及分组数量、启动后的状态读取错误，便于区分启动成功与节点展示失败。
同时包含系统时间、软件版本、架构、可用内存、swap 类型及必要工具是否可用。
地址池仅用原配置中的序号表示，不显示域名、IP、URL、响应正文、密码、令牌、
证书私钥、订阅内容或节点名称。核心日志按固定模板转换为安全错误类型，
不输出原始日志参数或内核连接日志。诊断读取不重发订阅请求，也不会改变代理状态。

若本地服务本身无法启动，诊断接口也不可用，请按前面的后台连接检查收集启动状态。
不要为排查问题关闭 TLS 校验、订阅加密验签或内存保护。

面板 API 使用与 Windows / Android SDK 相同的 HTTP/1.1、JSON UTF-8 和 Accept 头，
以减少 HTTP/2 网关兼容性差异；OSS 和加密订阅下载仍保留原协议协商。
协议适配不关闭 HTTPS、服务端证书校验或 API 客户端证书认证。

### 更精确的网络和内核诊断（格式版本 3）

网络记录区分“本阶段耗时”和“请求累计耗时”，通过数值请求编号、连接尝试编号关联事件。
包含 DNS 返回的 IPv4 / IPv6 数量、实际连接地址族、连接是否复用、TLS 版本、
协议、会话恢复及证书验证链数量；不包含实际 IP、域名、证书内容或请求正文。
还会记录本次请求的总预算、握手和响应头等待预算、剩余截止时间，以及响应正文读取
耗时与字节数。超时原因区分调用方截止、请求总时限、TLS 握手和响应头等待。
没有足够依据时标为未知，不从“已发送请求”推断服务器已经处理。

获取订阅信息采用独立的总时限 75 秒、TLS 握手时限 30 秒、响应头等待时限 60 秒，
避免慢握手挤占原 30 秒总预算。加密订阅下载也使用 75 秒总时限，覆盖收到响应头后完整读取
正文的时间；只有完整下载的订阅才进入 APXS 验签和解密，失败的部分正文会擦除。
OSS、登录和账户等其他请求保持原有 30 秒总时限，调用方更短的截止仍生效。
已发出的 `getSubscribe` 与一次性订阅下载仍不自动重放，证书校验、mTLS 和内存策略不变。

只有获取订阅信息接口的网络超时会使该 API 地址在当前会话内冷却 2 分钟。
下次手动开启代理时，仍随机选择未冷却的 API 地址；全部冷却时只尝试最早到期的一个地址。
到期、OSS 移除地址、成功取得订阅信息或退出登录时清除相应冷却；取消操作、证书错误、
账户拒绝及订阅下载失败不误计为该接口超时。冷却状态仅留在内存，不写文件。
页面区分获取订阅信息超时与加密订阅下载超时，失败后保留登录状态，可直接重试。
诊断记录增加安全的地址选择/冷却剩余时间和安装包修订号，不记录实际地址及认证信息。

内核初始化另行记录通用设置、节点、规则提供器、规则、DNS 等解析阶段，以及控制接口和
配置应用阶段。首次加载 GeoIP、GeoSite、MMDB 或 ASN 数据库时记录资源类别、下载结果及
独立耗时；只保留安全错误分类，不保留下载地址、文件路径、规则正文或原始错误文本。
GEOIP 规则初始化与实际下载资源分开显示；GEOIP 规则可能使用 GeoIP DAT 或 MMDB，
实际资源类别以“下载地理规则库”记录为准。
停止和失败后的清理过程以独立记录包裹空配置初始化，不能把清理记录当成原启动成功。
配置应用的完成表示同步调用返回，监听服务是否就绪仍以各监听接口记录和节点查询结果为准。

`geo-auto-update: false` 关闭周期更新，不会关闭缺少地理规则库时的首次下载。
安装包随附与桌面 / 移动版本相同的公共 `geoip.metadb`、`GeoSite.dat` 和 `ASN.mmdb`，
启动时校验固定大小与 SHA-256，并在受保护的 tmpfs 运行目录创建指向安装资源的符号链接。
MMDB、GEOSITE 和 ASN 常用规则可以使用本地资源，不依赖首次在线下载这些文件。
这些是公共地理规则库；用户订阅和节点配置仍仅在内存验证、解密和加载。
`GeoIP.dat` 不在随包资源中，显式采用 DAT 模式的配置仍按原内核机制处理；
本次修改不删除 GEOIP / GEOSITE 规则，也不强改 `geodata-mode` 或其分流含义。

开发者在 Linux 构建：`bash openwrt/build.sh amd64`，可替换为 `arm64` 或 `armv7`。
构建环境必须已配置本站密钥、签名 OSS 地址及相应证书。


## Independent branded native packages

Native builds derive a stable lowercase brand identifier from `APP_NAME_EN`.
Short safe IDs are preserved; existing dotted bundle IDs, Unicode or long names
receive a bounded slug plus a hash of the full original identifier. Each brand
must use its own identifier; reusing one means upgrading that same brand.
The legacy `apex_ua_net_fbcl_bfd4eda921e8` identifier is also hashed to avoid its reserved package name. Display names and logos may change
without changing this identifier. No brand names are hardcoded.

Packages are named `apex-<brand>` and own separate binaries, LuCI modules/routes,
ACL files, static assets, UCI configuration, init scripts, documentation and
geodata. Control sockets and runtime directories are separate too. Multiple
brands can be installed, logged into and configured independently. Default port
blocks are brand-derived; installation reallocates a colliding block without
writing another brand's configuration. Manually configured occupied ports are
still rejected by listener readiness checks.

Only one branded client can own router-wide transparent proxy/DNS interception
at a time. Stop that client's proxy before starting interception in another.
Cleanup from an inactive brand does not remove the owner's firewall rules.
A running legacy transparent proxy is detected and must be stopped first.
Old packages do not understand the ownership lock: do not subsequently start
legacy interception alongside a new brand.

The legacy `apex-ua-net-fbcl-bfd4eda921e8` package and its configuration are not automatically
removed or imported. New branded packages can be installed alongside it; log in
and configure the desired new brand separately. Builds without `APP_NAME_EN`
retain the legacy layout. Native IPK/APK is required for branded builds; the
legacy portable installer does not support namespaced brands.

The build seals a file digest manifest before SDK staging and verifies it before
and after copying. Every SDK build uses a fresh staging directory. The broker
rejects mixed-brand delivery matrices; logo content revisions invalidate stale
browser images. Build timestamps become package revisions so rebuilt packages
are distinguishable even when the application version is unchanged.
