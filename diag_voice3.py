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
    ("sed -n '60,140p' /etc/asterisk/pjsip.conf", 6),
    ("tcpdump -i pon.43 -n -s 0 -w /tmp/sip.pcap port 5060 2>/dev/null & echo $! > /tmp/tcpdump.pid; sleep 1; echo started", 6),
    ("asterisk -rx 'pjsip send register ims-line1' 2>&1", 6),
    ("sleep 4; kill $(cat /tmp/tcpdump.pid) 2>/dev/null; echo killed", 8),
    ("tcpdump -r /tmp/sip.pcap -nn -A 2>/dev/null | head -80", 10),
]:
    run(c, wait=w)

ser.close(); print("[done]")
