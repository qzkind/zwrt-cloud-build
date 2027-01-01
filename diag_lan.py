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
    "ip neigh show dev br-lan",
    "ping -c 3 -W 1 18.18.18.2",
    "netstat -tlnp 2>/dev/null | grep -E ':22 |:80 |:443 ' ",
    "iptables -L INPUT -n --line-numbers 2>/dev/null | head -40",
    "brctl show 2>/dev/null; bridge link show 2>/dev/null | head -20",
]
for c in cmds:
    run(c, wait=4.0)

ser.close()
print("[done]")
