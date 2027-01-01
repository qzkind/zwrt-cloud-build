# -*- coding: utf-8 -*-
import serial
import time
import sys

PORT = "COM3"
BAUD = 115200

ser = serial.Serial(PORT, BAUD, timeout=0.5)
print("[open] %s @ %d" % (PORT, BAUD), flush=True)

def run(cmd, wait=3.0, marker="__DONE__"):
    # 清空输入缓冲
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
    txt = out.decode("utf-8", "replace")
    # 去掉回显命令本身和 marker 行
    print("### CMD: %s" % cmd)
    print(txt)
    print("")
    return txt

cmds = [
    "ip addr show",
    "ip link show",
    "dmesg | tail -40",
    "logread | tail -60",
]
for c in cmds:
    run(c, wait=4.0)

ser.close()
print("[done]")
