# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0)
ser.reset_input_buffer()
def run(cmd, wait=8.0, marker="ZZQZZ"):
    ser.reset_input_buffer()
    ser.write(b"\n"); time.sleep(0.4); ser.write(b"\x03"); time.sleep(0.3)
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
    print("### CMD: %s" % cmd); print("\n".join(lines).strip()[-1200:]); print("")
for c, w in [
    ("grep -n 'server_uri\\|outbound_proxy\\|client_uri\\|contact_user\\|^line=' /etc/asterisk/pjsip.conf", 6),
    ("asterisk -rx 'pjsip show registrations' 2>&1", 10),
    ("asterisk -rx 'pjsip show contacts' 2>&1", 8),
    ("ps w | grep asterisk | grep -v grep", 6),
]:
    run(c, wait=w)
ser.close()
