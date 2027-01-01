# -*- coding: utf-8 -*-
"""等待 PC 以太网口链路接通（网线插入设备 LAN 口）。检测到后退出 0。"""
import subprocess
import time
import sys

def link_up():
    out = subprocess.run(["ipconfig"], capture_output=True).stdout.decode("gbk", "replace")
    # 找到“以太网适配器 以太网:”段，看是否仍有“媒体已断开连接”
    idx = out.find("以太网适配器 以太网:")
    if idx < 0:
        return False
    seg = out[idx:idx + 400]
    return "媒体已断开连接" not in seg

print("等待以太网口插线...", flush=True)
t0 = time.time()
while time.time() - t0 < 3600:
    if link_up():
        print("LINK_UP %s" % time.strftime("%H:%M:%S"), flush=True)
        sys.exit(0)
    time.sleep(15)
print("TIMEOUT waiting link", flush=True)
sys.exit(2)
