# -*- coding: utf-8 -*-
import serial
import time

PORT = "COM3"
BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=0.5)
print("[open]", flush=True)

def run(cmd, wait=4.0, marker="__DONE__"):
    ser.reset_input_buffer()
    ser.write((cmd + "; echo " + marker + "\n").encode())
    ser.flush()
    out = b""
    t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(4096)
        if d:
            out += d
            if marker.encode() in out:
                break
    print("### CMD: %s" % cmd)
    print(out.decode("utf-8", "replace"))
    print("")

cmds = [
    "uci show | grep -iE 'pon|gpon|epon|onu|ont|llid|vlan' ",
    "cat /sys/class/net/pon/operstate 2>/dev/null; cat /sys/class/net/pon/carrier 2>/dev/null",
    "logread | grep -iE 'pon|epon|oam|mpcp|register|auth' | tail -40",
    "ubus call network.interface.pon status 2>/dev/null",
]
for c in cmds:
    run(c, wait=4.0)

ser.close()
print("[done]")
