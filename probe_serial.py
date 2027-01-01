# -*- coding: utf-8 -*-
import serial
import time
import sys

PORT = "COM3"
BAUD = 115200

ser = serial.Serial(PORT, BAUD, timeout=1)
print("[open] %s @ %d" % (PORT, BAUD), flush=True)

# 发送回车 + 常见命令探测 console 是否存活
probes = [b"\r\n", b"\r\n", b"echo ALIVE\r\n", b"\r\n", b"uname -a\r\n", b"\r\n"]
for p in probes:
    ser.write(p)
    ser.flush()
    time.sleep(1.5)
    # 读响应
    got = ser.read(4096)
    if got:
        print("[RX %d bytes]" % len(got))
        print(got.decode("utf-8", "replace"))
    else:
        print("[no response to %r]" % p)

ser.close()
print("[done]")
