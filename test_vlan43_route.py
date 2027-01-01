# -*- coding: utf-8 -*-
"""临时验证 pon.43 与 pppoe-wan2 到公网的真实可达性，测完恢复路由"""
import serial
import time

ser = serial.Serial("COM3", 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()


def run(cmd, wait=12.0, marker="ZZQZZ"):
    ser.reset_input_buffer()
    ser.write(b"\n")
    time.sleep(0.25)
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
    idx = txt.rfind(marker)
    if idx >= 0:
        txt = txt[:idx]
    lines = txt.splitlines()
    while lines and ("root@ZWRT" in lines[-1] or marker[:3] in lines[-1]):
        lines.pop()
    print("### CMD: %s" % cmd)
    print("\n".join(lines).strip())
    print("")


cmds = [
    # 1. 强制 223.5.5.5 走 pon.43 网关
    ("ip route add 223.5.5.5/32 via 9.224.224.1 dev pon.43", 5),
    ("ping -c 3 -W 1 223.5.5.5", 10),
    ("ip route del 223.5.5.5/32 via 9.224.224.1 dev pon.43", 5),
    # 2. 强制 223.5.5.5 走 pppoe-wan2 网关
    ("ping -c 3 -W 1 10.38.100.1", 10),
    ("tcpdump -i pon.43 -n -c 8 host 223.5.5.5 2>&1", 10),
    # 3. 检查 43 的 DHCP 选项（网关/DNS）
    ("cat /var/run/udhcpc-pon.43.pid 2>/dev/null; env 2>/dev/null | grep -i dns | head", 5),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
