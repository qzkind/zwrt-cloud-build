local m, s, o

-- 主标题
m = Map("apex_ua_net_fbcl_bfd4eda921e8", require("luci.model.apex_ua_net_fbcl_bfd4eda921e8_brand").get().name, "快速、可靠的透明代理服务")
m.redirect = false

-- ============================================
-- 非敏感网络偏好
-- ============================================
s = m:section(TypedSection, "apex_ua_net_fbcl_bfd4eda921e8", "DNS 配置")
s.anonymous = true
s.addremove = false
o = s:option(ListValue, "dns_mode", "DNS 模式")
o:value("fake-ip", "fake-ip")
o:value("redir-host", "redir-host")
o.default = "fake-ip"
o.description = "fake-ip: 虚拟IP地址；redir-host: 重定向主机名"

-- ============================================
-- 高级选项 - 端口配置
-- ============================================
s = m:section(TypedSection, "apex_ua_net_fbcl_bfd4eda921e8", "端口配置")
s.anonymous = true
s.addremove = false
s.collapsible = true
s.collapsed = false

o = s:option(Value, "mixed_port", "混合端口（HTTP+SOCKS）")
o.datatype = "port"
o.default = "35230"

o = s:option(Value, "tproxy_port", "TProxy 端口")
o.datatype = "port"
o.default = "35232"

o = s:option(Value, "redir_port", "Redirect 端口")
o.datatype = "port"
o.default = "35231"

o = s:option(Value, "dns_port", "DNS 端口")
o.datatype = "port"
o.default = "35233"

o = s:option(Value, "api_port", "外部控制器端口")
o.datatype = "port"
o.default = "35234"

-- ============================================
-- 高级选项 - 网络选项
-- ============================================
s = m:section(TypedSection, "apex_ua_net_fbcl_bfd4eda921e8", "网络选项")
s.anonymous = true
s.addremove = false
s.collapsible = true
s.collapsed = false

o = s:option(Flag, "transparent_proxy", "启用透明代理（nftables tproxy）")
o.default = "1"

o = s:option(Flag, "dns_hijack", "劫持 DNS（53 端口 → apex_ua_net_fbcl_bfd4eda921e8）")
o.default = "1"

o = s:option(Flag, "allow_lan", "允许 LAN 访问")
o.default = "1"

m.description = "仅保存端口和网络偏好。账户密码、会话、订阅及节点不会保存到 UCI。修改并应用会重启客户端，需要重新登录。"

function m.on_after_commit(self)
    luci.sys.call("chmod 600 /etc/config/apex_ua_net_fbcl_bfd4eda921e8; /etc/init.d/apex_ua_net_fbcl_bfd4eda921e8 restart >/dev/null 2>&1 &")
end

return m
