# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
ser = serial.Serial(PORT, BAUD := 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()


def run(cmd, wait=8.0, marker="ZZQZZ"):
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
    # 去掉最后一行 shell prompt 残片
    lines = txt.splitlines()
    while lines and ("root@ZWRT" in lines[-1] or marker[:3] in lines[-1]):
        lines.pop()
    print("### CMD: %s" % cmd)
    print("\n".join(lines).strip())
    print("")


cmds = [
    ("ip rule show", 6),
    ("ip route show table all | head -50", 8),
    ("cat /proc/sys/net/ipv4/ip_forward", 4),
    ("uci show firewall", 8),
    ("nft list ruleset 2>/dev/null | head -120", 10),
    ("ping -c 2 -W 1 10.38.100.1", 10),
    ("ping -c 2 -W 1 223.5.5.5", 10),
    ("tcpdump -i pppoe-wan2 -n -c 6 2>&1", 10),
    ("cat /usr/bin/apex-mwan3-fix.sh | head -60", 6),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
