# -*- coding: utf-8 -*-
"""干净同步地读取设备 VLAN/WAN 页面配置与连通性"""
import serial
import time

PORT = "COM3"
ser = serial.Serial(PORT, 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()


def run(cmd, wait=15.0, marker="ZZQZZ"):
    # 先把 shell 同步到空闲状态
    ser.reset_input_buffer()
    ser.write(b"\n")
    time.sleep(0.3)
    ser.reset_input_buffer()
    marker_b = ("___" + marker + "___").encode()
    ser.write((cmd + "; echo " + marker + "\n").encode())
    ser.flush()
    out = b""
    t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker_b in out:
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
    ("uci show ports", 8),
    ("cat /etc/config/ports", 8),
    ("ping -c 2 -W 1 9.224.224.1", 12),
    ("ping -c 2 -W 1 223.5.5.5", 12),
    ("ping -I pon.43 -c 2 -W 1 223.5.5.5", 12),
    ("nslookup www.baidu.com 218.85.157.99", 12),
    ("ip -s -br link show pon.43", 6),
    ("ip -s -br link show pon.41", 6),
    ("ip -br addr show pon.43; ip -br addr show pon.41", 6),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
