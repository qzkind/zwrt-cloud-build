# -*- coding: utf-8 -*-
"""诊断设备上 WAN / PPPoE 配置与运行状态"""
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()


def run(cmd, wait=6.0, marker="ZZDONEZZ"):
    ser.reset_input_buffer()
    ser.write((cmd + "; echo " + marker + "\n").encode())
    ser.flush()
    out = b""
    t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out:
                break
    txt = out.decode("utf-8", "replace")
    # 截取 marker 之前内容并去掉首行命令回显
    idx = txt.rfind(marker)
    if idx >= 0:
        txt = txt[:idx]
    lines = txt.splitlines()
    if lines and cmd[:30] in lines[0]:
        lines = lines[1:]
    print("### CMD: %s" % cmd)
    print("\n".join(lines).strip())
    print("")


cmds = [
    ("date; uname -a", 4),
    ("uci show network", 8),
    ("ip -br addr show", 6),
    ("ip route show", 5),
    ("ifstatus wan 2>/dev/null", 6),
    ("for i in $(uci -q get network.wan.device 2>/dev/null) pppoe-wan wan; do echo ==$i==; ip -br link show $i 2>/dev/null; done", 5),
    ("ps | grep -E 'pppd|netifd|pppoe|udhcpc|dhcpcd' | grep -v grep", 5),
    ("logread -e pppoe -e pppd -e netifd -e wan | tail -60", 8),
    ("logread | tail -40", 8),
    ("cat /sys/class/net/lan5/operstate 2>/dev/null; cat /sys/class/net/lan5/statistics/rx_bytes 2>/dev/null", 4),
    ("uci show dhcp 2>/dev/null | head -60", 6),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
