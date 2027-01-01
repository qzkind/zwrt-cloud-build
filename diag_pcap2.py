# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=0.5)
print("[open]", flush=True)

def run(cmd, wait=12.0, marker="__DONE__"):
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

# 抓 ARP + ICMP，-c 限包数，避免无限等待
cmds = [
    "tcpdump -i br-lan -n -c 30 arp 2>&1",
    "tcpdump -i lan2 -n -c 10 2>&1",
]
for c in cmds:
    run(c, wait=12.0)

ser.close()
print("[done]")
