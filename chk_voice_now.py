# -*- coding: utf-8 -*-
import serial, time, sys
ser = serial.Serial("COM3", 115200, timeout=1.0)
ser.reset_input_buffer()

def run(cmd, wait=8.0, marker="ZZQZZ"):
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
    ("cat /etc/config/voice 2>/dev/null | grep -A20 ims", 6),
    ("grep -n 'server_uri\\|client_uri\\|contact\\|outbound_proxy\\|from_domain\\|from_user\\|realm\\|aor\\|max_contacts\\|rewrite_contact' /etc/asterisk/pjsip.conf | head -60", 6),
    ("asterisk -rx 'pjsip show registrations' 2>&1", 8),
    ("asterisk -rx 'pjsip show contacts' 2>&1", 8),
]:
    run(c, wait=w)
ser.close()
