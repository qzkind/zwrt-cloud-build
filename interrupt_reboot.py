# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

# 尝试 Ctrl+C 中断卡住的 network restart
for attempt in range(3):
    ser.write(b"\x03")
    ser.flush()
    time.sleep(2)
    buf = ser.read(8192)
    txt = buf.decode("utf-8", "replace")
    has_prompt = "root@ZWRT" in txt or "# " in txt
    print("[ctrl-c attempt %d] prompt=%s raw=%r" % (attempt+1, has_prompt, txt[-120:]))
    if has_prompt:
        print(">>> 已夺回 shell")
        break

# 无论是否夺回，尝试发 reboot
print(">>> 发送 reboot 命令")
ser.write(b"reboot\r\n")
ser.flush()
time.sleep(2)
buf = ser.read(8192)
print(">>> reboot 响应:")
print(buf.decode("utf-8", "replace"))

ser.close()
print("[done]")
