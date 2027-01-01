# -*- coding: utf-8 -*-
import serial, time, re


class Sh:
    def __init__(self, port="COM3", baud=115200):
        self.ser = serial.Serial(port, baud, timeout=0.3)
        self.ser.write(b"stty -echo 2>/dev/null\n")
        time.sleep(0.3)
        self.drain()

    def drain(self, quiet=0.35, maxwait=2.0):
        buf = b""
        t0 = time.time()
        last = t0
        while time.time() - t0 < maxwait:
            d = self.ser.read(4096)
            if d:
                buf += d
                last = time.time()
            elif time.time() - last > quiet:
                break
        return buf

    def sync(self):
        self.ser.write(b"\x03")
        time.sleep(0.2)
        self.ser.write(b"\n")
        time.sleep(0.2)
        self.drain(quiet=0.25, maxwait=1.2)

    def run(self, cmd, wait=10.0, marker="ZZQ9X"):
        self.sync()
        self.ser.reset_input_buffer()
        self.ser.write((cmd + "; echo " + marker + "\n").encode())
        self.ser.flush()
        out = b""
        pat = re.compile(rb"[\r\n]" + marker.encode() + rb"[\r\n]")
        t0 = time.time()
        while time.time() - t0 < wait:
            d = self.ser.read(8192)
            if d:
                out += d
                if pat.search(out):
                    break
        txt = out.decode("utf-8", "replace")
        m = re.search(r"[\r\n]" + re.escape(marker) + r"[\r\n]", txt)
        if m:
            txt = txt[:m.start()]
        lines = txt.splitlines()
        # 去掉起始的 prompt / 空行 / 回显命令残余
        while lines and (lines[0].strip() == "" or "root@ZWRT" in lines[0]):
            lines.pop(0)
        while lines and ("root@ZWRT" in lines[-1] or lines[-1].strip() == marker):
            lines.pop()
        print("### %s" % cmd)
        print("\n".join(lines).strip())
        print()
        return "\n".join(lines)

    def close(self):
        self.ser.close()
