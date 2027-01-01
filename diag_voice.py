# -*- coding: utf-8 -*-
"""诊断语音/IMS 注册状态与到 SBC 的专网连通性"""
import serial
import time

ser = serial.Serial("COM3", 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()


def run(cmd, wait=10.0, marker="ZZQZZ"):
    ser.reset_input_buffer()
    ser.write(b"\n")
    time.sleep(0.25)
    ser.reset_input_buffer()
    ser.write((cmd + "; echo " + marker + "\n").encode())
    ser.flush()
    out = b""
    t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out:
                break
    txt = out.decode("utf-8", "replace")
    idx = txt.rfind(marker)
    if idx >= 0:
        txt = txt[:idx]
    lines = txt.splitlines()
    while lines and ("root@ZWRT" in lines[-1] or marker[:3] in lines[-1]):
        lines.pop()
    print("### CMD: %s" % cmd)
    print("\n".join(lines).strip())
    print("")


cmds = [
    ("uci show voice", 8),
    ("ps | grep -iE 'asterisk|voice|sip' | grep -v grep", 5),
    ("/etc/init.d/voice srv_status 2>&1", 10),
    ("asterisk -rx 'pjsip show registrations' 2>&1", 10),
    ("asterisk -rx 'pjsip show endpoint trunk1' 2>&1 | head -40", 10),
    ("ping -c 2 -W 1 172.31.42.1", 10),
    ("timeout 8 tcpdump -i pon.43 -n -c 12 port 5060 2>&1", 12),
    ("tail -80 /var/log/asterisk/messages 2>/dev/null || ls -la /var/log/asterisk/", 8),
]
for c, w in cmds:
    run(c, wait=w)

ser.close()
print("[done]", flush=True)
