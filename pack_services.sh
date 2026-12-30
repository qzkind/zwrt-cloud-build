#!/bin/bash
# G100 服务打包脚本：把 final-root-current 的自研服务 + x86emu 测速后端
# 纳入 zwrt-cloud-build/files/，随固件一起编译。
# 注意：飞鸟(apex) 已改用官方 apk 解包产物，直接落盘在 files/，本脚本不再处理。
set -e

SRC=/d/workbuddy/g100-tftp/final-root-current
DST=/d/workbuddy/zwrt-cloud-build/files
X86EMU=/d/workbuddy/2026-12-22-08-42-19/x86emu-stage

mkdir -p "$DST"

echo "=== [1/6] 复制 LuCI 应用 config / init.d ==="
# 注意：apex 已改用官方包（files/ 内已直接落好 official 26 文件，勿从 SRC 覆盖）
# 注意：pppoe-accounts 由 git 直接管理在 files/（新版含在线列表 + START=40 + auto 前缀），
#       SRC(final-root-current) 内是旧版，勿加入下面复制列表，否则会覆盖回退丢失在线列表。
for a in voice speedtest vpn ports flowctl; do
  [ -f "$SRC/etc/config/$a" ] && cp -v "$SRC/etc/config/$a" "$DST/etc/config/" 2>/dev/null || true
done
# 确保目录存在再复制 config
mkdir -p "$DST/etc/config"
for a in voice speedtest vpn ports flowctl; do
  cp "$SRC/etc/config/$a" "$DST/etc/config/$a"
done

mkdir -p "$DST/etc/init.d"
for a in voice speedtest vpn ports flowctl netdiag diag apex-mwan3-fix apex-traffic zz-apex-boot btssv; do
  cp "$SRC/etc/init.d/$a" "$DST/etc/init.d/$a"
  chmod 755 "$DST/etc/init.d/$a"
done

echo "=== [2/6] 复制 LuCI menu.d / acl.d / view.js ==="
mkdir -p "$DST/usr/share/luci/menu.d" "$DST/usr/share/rpcd/acl.d" "$DST/www/luci-static/resources/view"
for a in voice speedtest vpn ports flowctl netdiag diag; do
  cp "$SRC/usr/share/luci/menu.d/luci-app-$a.json" "$DST/usr/share/luci/menu.d/"
  cp "$SRC/usr/share/rpcd/acl.d/luci-app-$a.json" "$DST/usr/share/rpcd/acl.d/"
  cp "$SRC/www/luci-static/resources/view/$a.js" "$DST/www/luci-static/resources/view/"
done

echo "=== [3/6] 复制依赖/辅助文件 ==="
mkdir -p "$DST/usr/share/netdiag" "$DST/usr/lib/ucode" "$DST/usr/bin"
cp "$SRC/usr/share/netdiag/conn_test.uc" "$DST/usr/share/netdiag/"
cp "$SRC/usr/lib/ucode/socket.so" "$DST/usr/lib/ucode/"
cp "$SRC/etc/apex_traffic.nft" "$DST/etc/"
cp "$SRC/usr/bin/apex-mwan3-fix.sh" "$DST/usr/bin/"
cp "$SRC/usr/bin/apex-traffic-save.sh" "$DST/usr/bin/"
chmod 755 "$DST/usr/bin/apex-mwan3-fix.sh" "$DST/usr/bin/apex-traffic-save.sh"
mkdir -p "$DST/etc/hotplug.d/iface"
cp "$SRC/etc/hotplug.d/iface/27-apex-mwan3-fix" "$DST/etc/hotplug.d/iface/"
chmod 755 "$DST/etc/hotplug.d/iface/27-apex-mwan3-fix"

echo "=== [4/6] x86emu 测速后端 -> /usr/share/x86emu ==="
mkdir -p "$DST/usr/share/x86emu/sysroot/lib64"
cp "$X86EMU/qemu-x86_64-static" "$DST/usr/share/x86emu/"
cp "$X86EMU/BTSSVDownServiceNew" "$DST/usr/share/x86emu/"
cp "$X86EMU/btssv-run.sh" "$DST/usr/share/x86emu/"
chmod 755 "$DST/usr/share/x86emu/qemu-x86_64-static" "$DST/usr/share/x86emu/btssv-run.sh"
# 复制 sysroot 库，跳过 -gdb.py 调试文件
cp "$X86EMU"/sysroot/lib64/*.so* "$DST/usr/share/x86emu/sysroot/lib64/" 2>/dev/null || true
# 手动精确复制（避免 glob 遗漏带版本号的 .so）
for f in "$X86EMU"/sysroot/lib64/*; do
  case "$f" in *-gdb.py) continue;; esac
  cp "$f" "$DST/usr/share/x86emu/sysroot/lib64/"
done
echo "x86emu 文件数: $(find "$DST/usr/share/x86emu" -type f | wc -l)"

echo "=== [5/6] 修正 speedtest/btssv 路径 /overlay/x86emu -> /usr/share/x86emu ==="
sed -i 's|/overlay/x86emu|/usr/share/x86emu|g' "$DST/etc/init.d/speedtest"
sed -i 's|/overlay/x86emu|/usr/share/x86emu|g' "$DST/etc/init.d/btssv"
grep -n "x86emu" "$DST/etc/init.d/speedtest" | head -3
grep -n "x86emu" "$DST/etc/init.d/btssv" | head -3

echo ""
echo "=== 完成，files/ 结构总览 ==="
cd "$DST" && find . -type f | sort
