# -*- coding: utf-8 -*-
import serial, time, re, sys

ser = serial.Serial("COM3", 115200, timeout=1.0)
ser.reset_input_buffer()

def send(cmd, wait=10.0, marker="WXZZ"):
    ser.reset_input_buffer()
    ser.write(b"\r\n"); time.sleep(0.4)
    ser.reset_input_buffer()
    ser.write((cmd + "; echo " + marker + "\r\n").encode()); ser.flush()
    out = b""; t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out: break
    txt = out.decode("utf-8", "replace")
    i = txt.rfind(marker)
    if i >= 0: txt = txt[:i]
    return txt

def dial(num, secs=14):
    send("killall tcpdump 2>/dev/null; rm -f /tmp/n.pcap; echo ok", 4)
    send("(tcpdump -i pon.43 -n -s 0 -w /tmp/n.pcap udp port 5060 &); sleep 1; echo cap", 5)
    send("asterisk -rx 'channel originate Local/%s@from-601 application Wait(%d)' 2>&1 | head -3" % (num, secs), 5)
    time.sleep(secs + 1)
    txt = send("killall tcpdump 2>/dev/null; sleep 1; tcpdump -r /tmp/n.pcap -nn -t -A 2>/dev/null | tr -d '\\r' | grep -E '^(INVITE|SIP/2.0|Reason:|Warning:|P-Early-Media|PRACK|CANCEL)' | head -40; echo DONE", 10)
    lines = [l.strip() for l in txt.splitlines() if l.strip().startswith(("INVITE", "SIP/2.0", "Reason:", "Warning:", "P-Early-Media", "PRACK", "CANCEL"))]
    print("===== %s =====" % num)
    for l in lines: print("   ", l[:150])

for n in sys.argv[1:]:
    dial(n)
ser.close()
