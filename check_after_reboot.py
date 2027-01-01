# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

def run(cmd, wait=4.0, marker="__DONE__"):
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

# 等设备 boot 完成
print(">>> 等待 25 秒让系统完成启动 ...")
time.sleep(25)

cmds = [
    "hostname; uptime",
    "ip -br addr show br-lan 2>&1",
    "ip -br link show | grep -E 'lan[0-9]|br-lan'",
    "netstat -tln 2>/dev/null | grep -E ':80 |:22 '",
    "logread 2>/dev/null | tail -15",
]
for c in cmds:
    run(c, wait=4.0)

# 抓 6 秒包，看 PC 的 ping 是否到达
print(">>> 抓包 6 秒 (icmp/arp)，用 -c 1 避免卡死")
run("tcpdump -i br-lan -n -c 1 icmp or arp 2>&1", wait=7.0)

ser.close()
print("[done]")
