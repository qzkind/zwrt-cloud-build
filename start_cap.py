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
run("killall tcpdump 2>/dev/null; rm -f /tmp/ivr.pcap; (tcpdump -i pon.43 -n -s 0 -w /tmp/ivr.pcap udp &); sleep 1; ls -l /tmp/ivr.pcap", 8)
run("astmod 2>/dev/null; asterisk -rx 'core show settings' 2>/dev/null | grep -i 'console\\|verbose' | head -3", 6)
ser.close()
