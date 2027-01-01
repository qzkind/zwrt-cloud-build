# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

def run(cmd, wait=10.0, marker="ZZQZZ"):
    ser.reset_input_buffer()
    ser.write(b"\n"); time.sleep(0.25); ser.reset_input_buffer()
    ser.write((cmd + "; echo " + marker + "\n").encode()); ser.flush()
    out = b""; t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out: break
    txt = out.decode("utf-8", "replace"); idx = txt.rfind(marker)
    if idx >= 0: txt = txt[:idx]
    lines = txt.splitlines()
    while lines and ("root@ZWRT" in lines[-1] or marker[:3] in lines[-1]):
        lines.pop()
    print("### CMD: %s" % cmd); print("\n".join(lines).strip()); print("")

for c, w in [
    ("cat /var/log/asterisk/messages.log", 8),
    ("sed -n '1,60p' /etc/asterisk/pjsip.conf 2>/dev/null", 6),
    ("ping -c 2 -W 1 172.31.42.1", 10),
    ("ls -la /etc/asterisk/", 5),
]:
    run(c, wait=w)
ser.close(); print("[done]")
