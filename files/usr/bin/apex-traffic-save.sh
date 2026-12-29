#!/bin/sh
# 飞鸟本机 VPN 国外流量累计（每分钟由 crond 调用，幂等）
# counter 只保留最近一次累加以来的增量；累计值写入 /overlay（jffs2 持久分区）。
F=/overlay/apex_traffic_total
UP=$(nft list counter inet apex_traffic vpn_up 2>/dev/null | grep -oE 'bytes [0-9]+' | grep -oE '[0-9]+')
DOWN=$(nft list counter inet apex_traffic vpn_down 2>/dev/null | grep -oE 'bytes [0-9]+' | grep -oE '[0-9]+')
[ -z "$UP" ] && UP=0
[ -z "$DOWN" ] && DOWN=0
OLD_UP=0
OLD_DOWN=0
if [ -f "$F" ]; then
  set -- $(cat "$F")
  [ -n "$1" ] && OLD_UP=$1
  [ -n "$2" ] && OLD_DOWN=$2
fi
NEW_UP=$((OLD_UP + UP))
NEW_DOWN=$((OLD_DOWN + DOWN))
echo "$NEW_UP $NEW_DOWN" > "$F"
nft reset counter inet apex_traffic vpn_up >/dev/null 2>&1
nft reset counter inet apex_traffic vpn_down >/dev/null 2>&1
exit 0
