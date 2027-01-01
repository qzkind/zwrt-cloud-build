# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=0.5)
print("[open]", flush=True)

def run(cmd, wait=4.0, marker="__DONE__"):
    ser.reset_input_buffer()
    ser.write((cmd + "; echo " + marker + "\n").encode())
    ser.flush()
    out = b""
    t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(4096)
        if d:
            out += d
            if marker.encode() in out:
                break
    print("### CMD: %s" % cmd)
    print(out.decode("utf-8", "replace"))
    print("")

cmds = [
    "ps w | grep -E 'dropbear|uhttpd|nginx|lighttpd|httpd|sshd' | grep -v grep",
    "ip -br link show",
    "cat /proc/net/tcp | awk 'NR>1{print $2}' | sort -u",
    "nft list ruleset 2>/dev/null | grep -iE 'chain input|drop|reject|tcp dport (80|443|22)' | head -40",
    "dmesg | grep -iE 'link is (up|down)' | tail -25",
]
for c in cmds:
    run(c, wait=4.0)

ser.close()
print("[done]")
