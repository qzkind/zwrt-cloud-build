# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0); ser.reset_input_buffer()
def run(cmd, wait=10.0, marker="WXYZZ"):
    ser.reset_input_buffer(); ser.write(b"\r\n"); time.sleep(0.6)
    ser.write((cmd + "; echo " + marker + "\r\n").encode()); ser.flush()
    out = b""; t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out: break
    txt = out.decode("utf-8", "replace"); idx = txt.rfind(marker)
    if idx >= 0: txt = txt[:idx]
    print("### CMD: %s" % cmd); print(txt.strip()[-3000:]); print("")
for c, w in [
    ("sed -n '/^\\[from-601\\]/,/^\\[from-603\\]/p' /etc/asterisk/extensions.conf", 8),
    ("sed -n '1,90p' /etc/asterisk/pjsip.conf", 8),
    ("grep -n 'outbound-trunk' /etc/asterisk/extensions.conf | head; sed -n '/^\\[outbound-trunk\\]/,/^\\[from-601\\]/p' /etc/asterisk/extensions.conf | head -70", 8),
]:
    run(c, wait=w)
ser.close()
