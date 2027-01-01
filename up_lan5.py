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

# 1. up lan5
run("ip link set lan5 up", wait=3.0)
time.sleep(3)

# 2. 查看 lan5 状态
run("ip -br link show lan5", wait=3.0)
run("cat /sys/class/net/lan5/carrier /sys/class/net/lan5/speed 2>/dev/null", wait=3.0)

# 3. 记录 rx 初始值
run("cat /sys/class/net/lan5/statistics/rx_bytes", wait=3.0)

# 4. 等 6 秒再查 rx，看是否暴涨
print(">>> 等待 6 秒观察 rx 是否暴涨 ...")
time.sleep(6)
run("cat /sys/class/net/lan5/statistics/rx_bytes", wait=3.0)

ser.close()
print("[done]")
