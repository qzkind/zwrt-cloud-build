# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
ser = serial.Serial(PORT, BAUD := 115200, timeout=1.0)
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
    idx = txt.rfind(marker)
    if idx >= 0:
        txt = txt[:idx]
    lines = txt.splitlines()
    if lines and marker[:4] in lines[-1:][0]:
        lines = lines[:-1]
    print("### CMD: %s" % cmd)
    print("\n".join(lines).strip())
    print("")


cmds = [
    ("ifstatus wan2", 6),
    ("cat /etc/resolv.conf", 4),
    ("ls -l /tmp/resolv.conf.d/ /tmp/resolv.conf* 2>/dev/null; echo ---; cat /tmp/resolv.conf.d/resolv.conf.auto 2>/dev/null", 5),
    ("ps | grep dnsmasq | grep -v grep", 4),
    ("ping -c 3 -W 2 10.38.100.1", 8),
    ("ping -c 3 -W 2 223.5.5.5", 8),
    ("nslookup www.baidu.com 2>&1", 8),
    ("nslookup www.baidu.com 223.5.5.5 2>&1", 8),
    ("uci show firewall | head -80", 6),
    ("nft list ruleset 2>/dev/null | grep -nE 'nat|masquerade|snat|dnat|chain postrouting' | head -30", 6),
    ("cat /etc/ppp/peers/wan2 2>/dev/null; echo ---; cat /tmp/ppp/options.pppoe 2>/dev/null", 5),
    ("ip -6 route show", 5),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
