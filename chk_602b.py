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
    print("### CMD: %s" % cmd); print(txt.strip()[-3500:]); print("")
run("awk '/^\\[from-601\\]/,/^\\[from-602\\]/' /etc/asterisk/extensions.conf | head -25", 8)
run("awk '/^\\[from-602\\]/,/^\\[from-603\\]/' /etc/asterisk/extensions.conf | head -25", 8)
run("diff <(awk '/^\\[from-601\\]/,/^\\[from-602\\]/' /etc/asterisk/extensions.conf | grep -v '^\\[') <(awk '/^\\[from-602\\]/,/^\\[from-603\\]/' /etc/asterisk/extensions.conf | grep -v '^\\[') | head -20", 8)
run("grep -n 'ext602' -A6 /etc/config/voice", 8)
ser.close()
