# -*- coding: utf-8 -*-
import serial, time
ser = serial.Serial("COM3", 115200, timeout=1.0)
print("[open]", flush=True)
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
    return "\n".join(lines)

# 0. 先确认设备上的 init 脚本与仓库一致
run("grep -n 'server_uri\\|contact=sip\\|outbound_proxy' /etc/init.d/voice", 6)
# 1. 备份并修正 realm 为电信域
run("cp -n /etc/init.d/voice /tmp/voice.init.bak; cp -n /etc/config/voice /tmp/voice.cfg.bak; echo ok", 6)
run("uci set voice.ims.realm='fj.ctcims.cn'; uci commit voice; echo done", 6)
# 2. 修正 init 脚本：server_uri / contact 改为 SBC IP
run("sed -i 's|server_uri=sip://${realm}|server_uri=sip://${proxy}://${srvport}|; s|contact=sip://${realm}|contact=sip://${proxy}://${srvport}|' /etc/init.d/voice; grep -n 'server_uri=\\|contact=sip' /etc/init.d/voice", 6)
# 3. 重新生成配置并重启语音
run("/etc/init.d/voice gen_config; echo gen_rc=$?", 8)
run("grep -n -A22 '^\\[ims-line1\\]' /etc/asterisk/pjsip.conf | head -60", 6)
run("/etc/init.d/voice restart 2>&1 | tail -5; sleep 6; echo restarted", 15)
run("asterisk -rx 'pjsip show registrations' 2>&1", 8)
ser.close(); print("[done]")
