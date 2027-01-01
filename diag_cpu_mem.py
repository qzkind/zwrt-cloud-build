# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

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
    "uptime; cat /proc/loadavg",
    "free -m",
    "ps w | head -60",
    # 抓 D 状态(不可中断睡眠)进程 —— 这类就是"卡死"的进程
    "ps w | awk '$0 ~ / D / || NR==1 {print}'",
    "cat /proc/meminfo | grep -E 'MemFree|MemAvailable|Buffers|Cached|SwapTotal|SwapFree'",
]
for c in cmds:
    run(c, wait=4.0)

ser.close()
print("[done]")
