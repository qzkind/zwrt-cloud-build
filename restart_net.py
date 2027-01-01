# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=0.5)
print("[open]", flush=True)

def run(cmd, wait=10.0, marker="__DONE__"):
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
    return out

print("===== STEP1: 重启前抓包，看 PC 流量是否到达 =====")
run("tcpdump -i br-lan -n -c 20 icmp or arp 2>&1", wait=8.0)

print("===== STEP2: 软重启网络 =====")
run("echo restart-network-start", wait=2.0)
ser.write("/etc/init.d/network restart\n".encode())
ser.flush()
time.sleep(2.0)
# 读重启过程中的输出
buf = ser.read(8192)
print(">> network restart output:")
print(buf.decode("utf-8", "replace"))
time.sleep(12.0)
buf = ser.read(8192)
print(buf.decode("utf-8", "replace"))

print("===== STEP3: 重启后检查 br-lan 和 IP =====")
run("ip -br addr show br-lan; ip -br link show | grep -E 'lan|br-lan'", wait=6.0)

print("===== STEP4: 重启后再抓包 =====")
run("tcpdump -i br-lan -n -c 20 icmp or arp 2>&1", wait=8.0)

ser.close()
print("[done]")
