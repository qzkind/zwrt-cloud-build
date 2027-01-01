# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

# 抓 8 秒包，限制 -c 3，避免卡死；能抓到就说明 PC 流量进来了
ser.write(b"tcpdump -i br-lan -n -c 3 icmp or arp 2>&1; echo PKTDONE\n")
ser.flush()
start = time.time()
buf = b""
while time.time() - start < 9:
    d = ser.read(4096)
    if d:
        buf += d
        if b"PKTDONE" in buf:
            break

txt = buf.decode("utf-8", "replace")
print(">>> 抓包结果:")
print(txt)

# 判断是否抓到 PC 的包
if "18.18.18.2" in txt or "98:8f:e0:66:c2:e0" in txt:
    print("\n>>> [判定] 抓到 PC 流量！链路已恢复。")
elif "ARP" in txt or "ICMP" in txt or "echo" in txt or ">" in txt:
    print("\n>>> [判定] 抓到一些流量，但未见 PC(18.18.18.2)。")
else:
    print("\n>>> [判定] 8 秒内 0 个包，PC 流量仍未到达设备。")

ser.close()
print("[done]")
