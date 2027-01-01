# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

# 清理续行模式：发 Ctrl+C
for i in range(3):
    ser.write(b"\x03")
    ser.flush()
    time.sleep(1.5)
    buf = ser.read(4096)
    txt = buf.decode("utf-8", "replace")
    if "# " in txt or "root@" in txt:
        print("[cleanup ok] 提示符已恢复")
        break

# 再发一个回车确认
ser.write(b"\r\n")
ser.flush()
time.sleep(2)
buf = ser.read(4096)
print(">>> 清理后状态:", repr(buf.decode("utf-8", "replace")[-150:]))

def run(cmd, wait=5.0, marker="ZZDONEZZ"):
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
    "hostname; uptime",
    "ip -br addr show br-lan 2>&1",
    "ip -br link show | grep -E 'lan[0-9]|br-lan'",
    "netstat -tln 2>/dev/null | grep -E ':80 |:22 '",
]
for c in cmds:
    run(c, wait=5.0)

ser.close()
print("[done]")
