# -*- coding: utf-8 -*-
"""安全恢复 LAN5：UP 后连续采样 rx_bytes，检测到广播风暴/环路则立即自动 DOWN。"""
import serial
import time
import re

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
ser.reset_input_buffer()

def run(cmd, wait=4.0, marker="ZZDONEZZ"):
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
    print("### CMD: %s" % cmd, flush=True)
    print(txt, flush=True)
    return txt

def rx():
    out = run("cat /sys/class/net/lan5/statistics/rx_bytes", wait=3.0)
    m = re.search(r'(\d+)', out)
    return int(m.group(1)) if m else None

print("[1] lan5 当前状态", flush=True)
run("ip -br link show lan5", wait=3.0)

print("[2] up lan5", flush=True)
run("ip link set lan5 up", wait=3.0)
time.sleep(1)

r0 = rx()
print("rx0 = %s" % r0, flush=True)
time.sleep(4)
r1 = rx()
print("rx1 = %s" % r1, flush=True)
d1 = (r1 - r0) if (r0 is not None and r1 is not None) else None
print("delta(4s) = %s  (%.2f MB)" % (d1, (d1/1024/1024) if d1 is not None else 0), flush=True)

time.sleep(4)
r2 = rx()
print("rx2 = %s" % r2, flush=True)
d2 = (r2 - r1) if (r1 is not None and r2 is not None) else None
print("delta(4s) = %s  (%.2f MB)" % (d2, (d2/1024/1024) if d2 is not None else 0), flush=True)

print("[3] carrier/speed", flush=True)
run("cat /sys/class/net/lan5/carrier /sys/class/net/lan5/speed 2>/dev/null", wait=3.0)

# 环路判定：4 秒 rx 增量 > 50MB 视为风暴（正常口 <1MB，环路口 ~333MB/s）
THRESH = 50 * 1024 * 1024
storm = (d1 is not None and d1 > THRESH) or (d2 is not None and d2 > THRESH)

if storm:
    print("!!! 检测到广播风暴/环路（rx 暴涨），立即重新 DOWN lan5 !!!", flush=True)
    run("ip link set lan5 down", wait=3.0)
    time.sleep(1)
    run("ip -br link show lan5", wait=3.0)
else:
    print(">>> lan5 已恢复，rx 增量正常，无环路迹象", flush=True)

ser.close()
print("[done]", flush=True)
