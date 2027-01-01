# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

def run(cmd, wait=5.0, marker="ZZDONEZZ"):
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

# 抓 br-lan 所有流量 8 个包，看网络现在有什么
run("tcpdump -i br-lan -n -c 8 2>&1", wait=6.0)

# 再查一次各口 rx 增量，确认 lan5 不再增长
cmd = "for p in lan1 lan2 lan3 lan4; do echo -n \"$p rx=$(cat /sys/class/net/$p/statistics/rx_bytes 2>/dev/null)\"; echo; done"
run(cmd, wait=4.0)

ser.close()
print("[done]")
