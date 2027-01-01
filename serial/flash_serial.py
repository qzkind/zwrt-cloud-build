# -*- coding: utf-8 -*-
"""通过串口向设备传输文件（Ruby 接收器 rx.rb + 分帧 ACK 协议）。
用法:
  python flash_serial.py push          # 只上传 rx.rb 并语法检查
  python flash_serial.py test          # 传 256KB 测试文件并校验
  python flash_serial.py go <baud>     # 传固件到 /tmp/fw.bin 并校验 sha256
"""
import base64
import hashlib
import os
import struct
import sys
import time

import serial

PORT = "COM3"
MAGIC = b"\xA5\x5A\xC3\x3C"
CMD_MARK = "ZZQ9X"
HERE = os.path.dirname(os.path.abspath(__file__))
RX_RB = os.path.join(HERE, "rx.rb")
FW = os.path.abspath(os.path.join(HERE, "..", "release_new",
      "zwrt-zte-zx279132-zte_g100-squashfs-sysupgrade.bin"))
FW_SHA = "4579640a1bbb7102733b9f58f385eead827decd04de546972225220146e14591"


def cksum(data, seq):
    return ((sum(data) + seq * 7919) * 2654435761) & 0xFFFFFFFF


class Dev:
    def __init__(self, baud=115200):
        # write_timeout 必须显式给大值：Windows 下未设置时沿用 read timeout，
        # transfer() 把 timeout 调到 0.02s 会让 8KB 块写入 20ms 即超时
        self.s = serial.Serial(PORT, baud, timeout=0.2, write_timeout=15)
        time.sleep(0.2)
        self.s.reset_input_buffer()

    def close(self):
        try:
            self.s.close()
        except Exception:
            pass

    def cmd(self, cmd, wait=12.0, quiet=False):
        s = self.s
        s.reset_input_buffer()
        s.write(b"\r\n")
        time.sleep(0.3)
        s.write((cmd + "; echo " + CMD_MARK + "\n").encode())
        out = b""
        t0 = time.time()
        while time.time() - t0 < wait:
            d = s.read(4096)
            if d:
                out += d
                if CMD_MARK.encode() in out:
                    break
        txt = out.decode("utf-8", "replace")
        if not quiet:
            print("### %s\n%s" % (cmd, txt.strip()[-1200:]), flush=True)
        return txt

    def push(self, local, remote):
        data = base64.b64encode(open(local, "rb").read()).decode()
        self.cmd("rm -f %s.b64 %s" % (remote, remote), quiet=True)
        for i in range(0, len(data), 360):
            self.cmd("printf '%%s\\n' '%s' >> %s.b64" % (data[i:i + 360], remote),
                     wait=5, quiet=True)
        txt = self.cmd("openssl base64 -d -in %s.b64 -out %s; wc -c %s; md5sum %s"
                       % (remote, remote, remote, remote))
        md5 = hashlib.md5(open(local, "rb").read()).hexdigest()
        print("  本地md5=%s" % md5, flush=True)
        if md5 not in txt:
            raise SystemExit("上传校验失败: %s" % txt)
        print("  上传 OK", flush=True)


def wait_tokens(ser, want_any, timeout):
    """读串口直到出现 want_any 中任一字节串，返回 (命中的串, 缓冲)。"""
    buf = b""
    t0 = time.time()
    while time.time() - t0 < timeout:
        d = ser.read(4096)
        if d:
            buf += d
            for w in want_any:
                if w in buf:
                    return w, buf
    return None, buf


def transfer(ser, path, blocksize=4096, ack_to=4.0, max_retry=15):
    old_to = ser.timeout
    old_wto = ser.write_timeout
    ser.write_timeout = 15
    ser.timeout = 0.02
    try:
        return _transfer(ser, path, blocksize, ack_to, max_retry)
    finally:
        ser.timeout = old_to
        ser.write_timeout = old_wto


def _transfer(ser, path, blocksize=4096, ack_to=4.0, max_retry=15):
    size = os.path.getsize(path)
    seq = 0
    offset = 0
    t0 = time.time()
    last_log = t0
    with open(path, "rb") as f:
        while True:
            data = f.read(blocksize)
            end = len(data) == 0
            if end:
                s = 0xFFFFFFFF
                hdr = MAGIC + struct.pack(">IH", s, 0)
                frame = hdr + struct.pack(">I", cksum(b"", s))
            else:
                s = seq & 0xFFFFFFFF
                hdr = MAGIC + struct.pack(">IH", s, len(data))
                frame = hdr + data + struct.pack(">I", cksum(data, s))
            if end:
                want_a = b"ACKEN"
            else:
                want_a = b"A" + struct.pack(">I", s)
            want_n = b"N" + struct.pack(">I", s)
            ok = False
            for attempt in range(max_retry):
                ser.reset_input_buffer()
                ser.write(frame)
                ser.flush()
                hit, junk = wait_tokens(ser, [want_a, want_n], ack_to)
                if hit == want_a:
                    ok = True
                    break
                if hit == want_n:
                    continue
            if not ok:
                raise SystemExit("块 seq=%d 发送失败(重试%d次)" % (s, max_retry))
            if end:
                break
            seq += 1
            offset += len(data)
            now = time.time()
            if now - last_log >= 15:
                speed = offset / (now - t0) / 1024.0
                pct = offset * 100.0 / size
                print("  %.1f%% %d/%d  %.1f KB/s  ETA %.0f min" %
                      (pct, offset, size, speed, (size - offset) / max(speed, 0.1) / 1024 / 60),
                      flush=True)
                last_log = now
    print("  全部块已确认, 用时 %.0f s" % (time.time() - t0), flush=True)


def main():
    action = sys.argv[1] if len(sys.argv) > 1 else "push"
    baud = int(sys.argv[2]) if len(sys.argv) > 2 else 115200
    dev = Dev(115200)
    try:
        if action == "push":
            dev.push(RX_RB, "/tmp/rx.rb")
            dev.cmd("ruby -c /tmp/rx.rb")
            return
        if action == "test":
            src = os.path.join(HERE, "test_rand.bin")
            if not os.path.exists(src):
                open(src, "wb").write(os.urandom(262144))
            dev.push(RX_RB, "/tmp/rx.rb")
            dev.cmd("ruby -c /tmp/rx.rb")
            dev.cmd("echo 1 > /proc/sys/kernel/printk")
            dev.cmd("rm -f /tmp/test.bin", quiet=True)
            cmd = "ruby /tmp/rx.rb /tmp/test.bin %d 20; echo RXRC=$?" % baud
            if baud == 115200:
                dev.s.write((cmd + "\n").encode())
                dev.s.flush()
                time.sleep(0.6)
                hit, buf = wait_tokens(dev.s, [b"READY"], 6.0)
                ser = dev.s
            else:
                dev.s.write((cmd + "\n").encode())
                dev.s.flush()
                time.sleep(0.5)
                dev.close()
                ser = serial.Serial(PORT, baud, timeout=0.2)
                dev.s = ser
                hit, buf = wait_tokens(ser, [b"READY"], 8.0)
                if not hit:
                    print("握手失败:", buf[-120:], flush=True)
                    dev.close()
                    dev = Dev(115200)
                    hit2, buf2 = wait_tokens(dev.s, [b"RESTORED", b"NORX"], 8.0)
                    print("恢复:", buf2[-120:], flush=True)
                    return
                time.sleep(0.3)
                ser.reset_input_buffer()
            if not hit:
                print("未收到 READY:", buf[-200:], flush=True)
                return
            print("接收器就绪 (%d)，开始发送测试文件" % baud, flush=True)
            transfer(ser, src, blocksize=8192, ack_to=3.0, max_retry=10)
            hit, buf = wait_tokens(ser, [b"RESTORED"], 10.0)
            print("尾包:", buf[-120:], flush=True)
            time.sleep(0.5)
            dev.close()
            time.sleep(0.8)
            dev = Dev(115200)
            dev.cmd("echo 7 > /proc/sys/kernel/printk", quiet=True)
            txt = dev.cmd("md5sum /tmp/test.bin; ls -l /tmp/test.bin", quiet=False)
            print("本地md5=%s" % hashlib.md5(open(src, "rb").read()).hexdigest(), flush=True)
            return
        if action == "go":
            dev.push(RX_RB, "/tmp/rx.rb")
            dev.cmd("ruby -c /tmp/rx.rb")
            dev.cmd("echo 1 > /proc/sys/kernel/printk")
            dev.cmd("ls -l /tmp/fw.bin 2>/dev/null; df -h /tmp | tail -1", quiet=True)
            cmd = "ruby /tmp/rx.rb /tmp/fw.bin %d 300; echo RXRC=$?" % baud
            if baud == 115200:
                dev.cmd("rm -f /tmp/fw.bin", quiet=True)
                dev.s.write((cmd + "\n").encode())
                dev.s.flush()
                time.sleep(0.6)
                hit, buf = wait_tokens(dev.s, [b"READY"], 6.0)
                if not hit:
                    raise SystemExit("未收到 READY: %r" % buf[-200:])
                print("接收器就绪 (115200)", flush=True)
                ser = dev.s
            else:
                # 确保命令以 115200 完整送达并被 shell 执行
                dev.s.write((cmd + "\n").encode())
                dev.s.flush()
                time.sleep(0.5)
                dev.s.reset_input_buffer()
                dev.close()
                ser = serial.Serial(PORT, baud, timeout=0.2)
                dev.s = ser
                hit, buf = wait_tokens(ser, [b"READY"], 8.0)
                if not hit:
                    print("高波特率握手失败:", buf[-120:], flush=True)
                    dev.close()
                    dev = Dev(115200)
                    hit2, buf2 = wait_tokens(dev.s, [b"RESTORED", b"NORX"], 8.0)
                    print("恢复情况:", buf2[-120:], flush=True)
                    raise SystemExit(2)
                print("接收器就绪 (%d): %r" % (baud, hit), flush=True)
                time.sleep(0.4)
                ser.reset_input_buffer()
            transfer(ser, FW, blocksize=8192, ack_to=5.0, max_retry=20)
            hit, buf = wait_tokens(ser, [b"RESTORED"], 15.0)
            print("尾包:", buf[-200:], flush=True)
            dev.close()
            time.sleep(1.0)
            dev = Dev(115200)
            dev.cmd("echo 7 > /proc/sys/kernel/printk")
            txt = dev.cmd("ls -l /tmp/fw.bin; sha256sum /tmp/fw.bin", wait=420)
            if FW_SHA not in txt:
                raise SystemExit("sha256 不一致!")
            print("固件传输完成且 sha256 校验通过", flush=True)
            return
    finally:
        try:
            dev.s.write(b"\necho 7 > /proc/sys/kernel/printk\n")
        except Exception:
            pass
        dev.close()


if __name__ == "__main__":
    main()
