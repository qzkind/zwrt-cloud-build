# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0); ser.reset_input_buffer()
ser.write(b"\r\n"); time.sleep(0.5); ser.reset_input_buffer()
ser.write(b"stty -echo; openssl base64 -in /tmp/lan.pcap 2>&1 | head -3; echo ZENDZ\r\n"); ser.flush()
out=b""; t0=time.time()
while time.time()-t0 < 8:
    d=ser.read(8192)
    if d:
        out+=d
        if b"ZENDZ" in out: break
print(repr(out[:600]))
ser.close()
