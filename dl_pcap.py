# -*- coding: utf-8 -*-
import serial, time, base64
ser = serial.Serial("COM3", 115200, timeout=1.0); ser.reset_input_buffer()
ser.write(b"\r\n"); time.sleep(0.5); ser.reset_input_buffer()
ser.write(b"openssl base64 -in /tmp/lan.pcap; echo ZENDB64Z\r\n"); ser.flush()
data = b""; t0 = time.time()
while time.time() - t0 < 12:
    d = ser.read(16384)
    if d: data += d
txt = data.decode("utf-8", "replace")
# 去掉命令行回显行
lines = [l for l in txt.splitlines() if "openssl base64" not in l and "echo ZENDB64Z" not in l and not l.startswith("root@")]
body = "\n".join(lines)
idx = body.rfind("ZENDB64Z")
if idx >= 0: body = body[:idx]
b64 = "".join(ch for ch in body if ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=")
raw = base64.b64decode(b64 + "=" * ((4 - len(b64) % 4) % 4))
open(r"D:/workbuddy/zwrt-cloud-build/lan.pcap", "wb").write(raw)
print("b64len:", len(b64), "bytes:", len(raw), "head:", raw[:4])
