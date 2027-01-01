# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

# 读 30 秒，看是否出现 reboot 的 boot 日志
start = time.time()
buf = b""
while time.time() - start < 30:
    d = ser.read(4096)
    if d:
        buf += d
        # 一旦看到内核启动/U-Boot 标志就提前结束
        if b"U-Boot" in buf or b"Linux version" in buf or b"Booting" in buf:
            time.sleep(2)
            buf += ser.read(4096)
            break

txt = buf.decode("utf-8", "replace")
print(">>> 捕获 %d 字节" % len(buf))
print(txt if txt else "(无输出)")

# 最后发个回车看当前状态
ser.write(b"\r\n")
ser.flush()
time.sleep(2)
r = ser.read(4096)
print(">>> 当前状态:")
print(r.decode("utf-8", "replace"))

ser.close()
print("[done]")
