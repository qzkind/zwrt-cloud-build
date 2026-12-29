#!/bin/sh
# 飞鸟(apex) 透明代理 × mwan3 mark 冲突修复（幂等）
# 确保 mwan3_prerouting 链首位放行飞鸟 tproxy mark，
# 防止 mwan3 "meta mark set meta mark & 0xffffc0ff" 抹掉飞鸟 mark 导致透明代理断网。
MARK="0x00b41f5e"
nft list chain inet mwan3 mwan3_prerouting >/dev/null 2>&1 || exit 0
nft list chain inet mwan3 mwan3_prerouting 2>/dev/null | grep -q "meta mark $MARK return" && exit 0
nft insert rule inet mwan3 mwan3_prerouting meta mark $MARK return 2>/dev/null
exit 0
