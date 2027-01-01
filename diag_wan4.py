# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
ser = serial.Serial(PORT, 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()


def run(cmd, wait=10.0, marker="ZZQZZ"):
    ser.reset_input_buffer()
    ser.write((b"\x03" if False else b""))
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
    # 保留从命令回显之后的内容；丢弃尾部 prompt
    while lines and ("root@ZWRT" in lines[-1] or marker[:3] in lines[-1]):
        lines.pop()
    print("### CMD: %s" % cmd)
    print("\n".join(lines).strip())
    print("")


cmds = [
    ("ping -c 2 -W 1 9.224.224.1", 10),
    ("ping -I pon.43 -c 2 -W 1 223.5.5.5", 10),
    ("ping -I pppoe-wan2 -c 2 -W 1 223.5.5.5", 10),
    ("nslookup www.baidu.com 218.85.157.99", 10),
    ("ip -s -br link show pon.43", 5),
    ("ip -s -br link show pon.41", 5),
    ("cat /tmp/resolv.conf.ppp", 4),
    ("cat /usr/share/zx279133/fw4-wan-ports.sh 2>/dev/null | head -50", 6),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
