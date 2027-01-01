# -*- coding: utf-8 -*-
import serial, time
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
    ("rm -f /tmp/sipr.pcap; (tcpdump -i pon.43 -n -s 0 -w /tmp/sipr.pcap udp port 5060 &) ; sleep 1; echo started", 6),
    ("asterisk -rx 'pjsip send register ims-line1' 2>&1", 5),
    ("sleep 3; pkill -TERM tcpdump; sleep 1; ls -l /tmp/sipr.pcap", 8),
    ("tcpdump -r /tmp/sipr.pcap -nn -A 2>/dev/null | head -120", 10),
]:
    run(c, wait=w)
ser.close()
