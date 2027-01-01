# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0)
print("[open]", flush=True)
ser.reset_input_buffer()

def run(cmd, wait=10.0, marker="ZZQZZ"):
    ser.reset_input_buffer()
    ser.write(b"\n"); time.sleep(0.3); ser.reset_input_buffer()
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
    return "\n".join(lines)

run("asterisk -rx 'pjsip show registrations' 2>&1", 8)
run("grep -n 'server_uri\\|^contact=' /etc/asterisk/pjsip.conf", 5)
# 直接在生成的 pjsip.conf 上把 server_uri/contact 改成 SBC IP
run("sed -i 's|server_uri=sip:fj.ctcims.cn|server_uri=sip:172.31.42.1:5060|; s|^contact=sip:fj.ctcims.cn|contact=sip:172.31.42.1:5060|' /etc/asterisk/pjsip.conf; grep -n 'server_uri\\|^contact=' /etc/asterisk/pjsip.conf", 6)
# 抓包 + 重载 + 注册
run("rm -f /tmp/sip2.pcap; tcpdump -i pon.43 -n -s 0 -w /tmp/sip2.pcap port 5060 2>/dev/null & echo $! > /tmp/tcpdump2.pid; sleep 1; echo started", 6)
run("asterisk -rx 'pjsip reload' 2>&1 | tail -3; sleep 2; asterisk -rx 'pjsip send register ims-line1' 2>&1; sleep 5; echo sent", 15)
run("kill $(cat /tmp/tcpdump2.pid) 2>/dev/null; sleep 1; echo killed", 6)
run("tcpdump -r /tmp/sip2.pcap -nn -a 2>/dev/null | head -40", 10)
run("asterisk -rx 'pjsip show registrations' 2>&1", 8)
run("tail -6 /var/log/asterisk/messages.log", 6)
ser.close(); print("[done]")
