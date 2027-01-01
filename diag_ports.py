# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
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
    print("### CMD: %s" % cmd)
    print(out.decode("utf-8", "replace"))
    print("")

# 查每个 lan 口的 carrier/speed/rx/tx
cmd = "for p in lan1 lan2 lan3 lan4 lan5; do echo -n \"$p carrier=$(cat /sys/class/net/$p/carrier 2>/dev/null) speed=$(cat /sys/class/net/$p/speed 2>/dev/null) rx=$(cat /sys/class/net/$p/statistics/rx_bytes 2>/dev/null) tx=$(cat /sys/class/net/$p/statistics/tx_bytes 2>/dev/null)\"; echo; done"
run(cmd, wait=5.0)

# 等 5 秒再查一次，看哪个口 rx 在增长
print(">>> 等待 5 秒后复测 rx/tx 增量 ...")
time.sleep(5)
run(cmd, wait=5.0)

ser.close()
print("[done]")
