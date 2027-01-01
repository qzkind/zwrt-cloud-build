# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0); ser.reset_input_buffer()
def run(cmd, wait=8.0, marker="WXYZZ"):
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
    print("### CMD: %s" % cmd); print(txt.strip()[-800:]); print("")
run("rm -f /tmp/lan.pcap; (tcpdump -i br-lan -n -s 0 -w /tmp/lan.pcap udp and \\( port 5060 or host 18.18.18.248 or host 18.18.18.2 \\) &); sleep 1; ps w | grep tcpdump | grep -v grep", 8)
ser.close()
