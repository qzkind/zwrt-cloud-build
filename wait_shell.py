# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

start = time.time()
round_no = 0
while time.time() - start < 40:
    round_no += 1
    ser.write(b"echo PING_ROUND\r\n")
    ser.flush()
    time.sleep(3)
    buf = ser.read(8192)
    txt = buf.decode("utf-8", "replace")
    # 判断是否出现了执行结果（echo 输出里应有 PING_ROUND 独立一行 + 提示符）
    has_prompt = "root@ZWRT" in txt or "# " in txt
    has_result = txt.count("PING_ROUND") >= 2  # 回显一次 + 执行输出一次
    print("[round %d] elapsed=%.0fs prompt=%s result=%s" % (round_no, time.time()-start, has_prompt, has_result))
    if has_prompt and has_result:
        print(">>> shell recovered! 输出片段:")
        print(txt)
        break
    elif txt.strip():
        print(">>> raw:", repr(txt[-200:]))

# 最终检查网络状态
ser.write(b"ip -br addr show br-lan 2>&1; echo NETOK\r\n")
ser.flush()
time.sleep(3)
buf = ser.read(8192)
print(">>> final network check:")
print(buf.decode("utf-8", "replace"))

ser.close()
print("[done]")
