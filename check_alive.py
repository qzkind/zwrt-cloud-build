# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)

# 先读掉可能残留的缓冲
time.sleep(1)
ser.reset_input_buffer()

# 发回车看提示符
ser.write(b"\r\n")
ser.flush()
time.sleep(2)
buf = ser.read(8192)
print(">>> after CR:")
print(buf.decode("utf-8", "replace"))

# 发 echo 测试
ser.write(b"echo STILL_ALIVE\r\n")
ser.flush()
time.sleep(2)
buf = ser.read(8192)
print(">>> after echo:")
print(buf.decode("utf-8", "replace"))

# 查网络状态
ser.write(b"ip -br addr show br-lan; ip -br link show | grep -E 'lan|br-lan|pon'\r\n")
ser.flush()
time.sleep(3)
buf = ser.read(8192)
print(">>> network state:")
print(buf.decode("utf-8", "replace"))

ser.close()
print("[done]")
