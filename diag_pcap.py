# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=0.5)
print("[open]", flush=True)

def run(cmd, wait=10.0, marker="__DONE__"):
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
    "cat /tmp/dhcp.leases 2>/dev/null",
    "for p in lan1 lan2 lan3 lan4 lan5; do echo -n \"$p: \"; cat /sys/class/net/$p/speed 2>/dev/null; done",
    "timeout 8 tcpdump -i br-lan -n -c 40 arp or icmp 2>&1 | head -40",
]
for c in cmds:
    run(c, wait=10.0)

ser.close()
print("[done]")
