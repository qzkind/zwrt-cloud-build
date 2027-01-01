# -*- coding: utf-8 -*-
import serial
import sys
import time
import datetime

PORT = "COM3"
BAUD = 115200
DURATION = int(sys.argv[1]) if len(sys.argv) > 1 else 30
OUT = "D:/workbuddy/zwrt-cloud-build/serial_dump.txt"

ser = serial.Serial(PORT, BAUD, timeout=1)
print("[open] %s @ %d 8N1" % (PORT, BAUD), flush=True)

start = time.time()
lines = []
buf = b""
last_activity = start
with open(OUT, "wb") as f:
    while time.time() - start < DURATION:
        data = ser.read(1024)
        if data:
            f.write(data)
            f.flush()
            buf += data
            last_activity = time.time()
            # 按行打印
            while b"\n" in buf:
                line, buf = buf.split(b"\n", 1)
                line = line.rstrip(b"\r")
                try:
                    print(line.decode("utf-8", "replace"))
                except Exception:
                    print(repr(line))
                lines.append(line)

total = time.time() - start
print("\n[summary] elapsed=%.1fs bytes=%d last_activity=%.1fs" % (
    total, sum(1 for _ in [0]), time.time() - last_activity), flush=True)

ser.close()
# 报告文件字节数
import os
sz = os.path.getsize(OUT)
print("[file] %s size=%d bytes" % (OUT, sz))
