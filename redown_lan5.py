# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

def run(cmd, wait=4.0, marker="ZZDONEZZ"):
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

# 立即 down lan5
run("ip link set lan5 down", wait=3.0)
time.sleep(2)

# 确认 down + rx 定格
run("ip -br link show lan5", wait=3.0)
run("cat /sys/class/net/lan5/statistics/rx_bytes", wait=3.0)

# 确认 br-lan 和其他口正常
run("ip -br link show | grep -E 'lan[0-9]|br-lan'", wait=3.0)

ser.close()
print("[done]")
