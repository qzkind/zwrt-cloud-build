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

# 1. down 掉 lan5
run("ip link set lan5 down", wait=3.0)
time.sleep(2)

# 2. 确认状态
run("ip -br link show | grep -E 'lan[0-9]|br-lan'", wait=3.0)
run("ip -br addr show br-lan", wait=3.0)

# 3. 抓 6 秒包看 PC 流量
print(">>> 抓包 6 秒 (icmp/arp) ...")
run("tcpdump -i br-lan -n -c 1 icmp or arp 2>&1", wait=7.0)

ser.close()
print("[done]")
