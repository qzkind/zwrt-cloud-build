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
    print("### CMD: %s" % cmd); print(txt.strip()[-1200:]); print("")
run("rm -f /tmp/t601.pcap; (tcpdump -i br-lan -n -s 0 -w /tmp/t601.pcap udp port 5060 and host 18.18.18.2 &); sleep 1; echo capstarted", 8)
run("asterisk -rx 'channel originate Local/s@ivr application Hangup' 2>&1; sleep 20; echo done", 28)
run("kill $(ps w | grep tcpdump | grep -v grep | awk '{print $1}') 2>/dev/null; sleep 1; tcpdump -r /tmp/t601.pcap -nn 2>/dev/null | head -20", 12)
run("asterisk -rx 'core show channels' 2>&1 | head -12", 8)
ser.close()
