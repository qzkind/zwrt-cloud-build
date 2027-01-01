# -*- coding: utf-8 -*-
import base64, hashlib, serial, time

PORT = "COM3"; BAUD = 115200
ser = serial.Serial(PORT, BAUD, timeout=0.5)
ser.write(b"\n"); time.sleep(0.3); ser.write(b"\x03"); time.sleep(0.4)
ser.reset_input_buffer(); ser.write(b"stty -echo\n"); time.sleep(0.3)

def upload(local_path, remote_tmp, chunk=320, delay=0.045, tag="EOFB64"):
    data = open(local_path, "rb").read()
    md5 = hashlib.md5(data).hexdigest()
    b64 = base64.b64encode(data).decode()
    ser.reset_input_buffer()
    ser.write(("cat > %s <<'%s'\n" % (remote_tmp, tag)).encode()); ser.flush(); time.sleep(0.2)
    for i in range(0, len(b64), chunk):
        ser.write((b64[i:i+chunk] + "\n").encode()); ser.flush(); time.sleep(delay)
    ser.write(("%s\n" % tag).encode()); ser.flush(); time.sleep(1.0)
    ser.reset_input_buffer()
    return md5

def sh(cmd, wait=3.0, marker="ZDONE"):
    ser.reset_input_buffer()
    ser.write(("\n" + cmd + "; echo " + marker + "\n").encode()); ser.flush()
    out = b""; t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out: break
    txt = out.decode("utf-8", "replace"); idx = txt.rfind(marker)
    if idx >= 0: txt = txt[:idx]
    print("### " + cmd); print(txt.strip()[-1500:]); print()
    return txt

md5_local = upload(r"D:/workbuddy/zwrt-cloud-build/files/etc/init.d/voice", "/tmp/voice.b64")
print("local md5:", md5_local)
sh("openssl base64 -d -in /tmp/voice.b64 -out /tmp/voice.new && md5sum /tmp/voice.new", 4)
sh("cp /tmp/voice.new /etc/init.d/voice && chmod +x /etc/init.d/voice && md5sum /etc/init.d/voice", 4)
sh("/etc/init.d/voice gen_config >/dev/null 2>&1; sed -n '/^\\[ims-line1\\]/,/^\\[ims-line1\\]/p' /etc/asterisk/pjsip.conf | head -3; grep -n 'server_uri\\|outbound_proxy\\|client_uri\\|contact_user\\|^line=' /etc/asterisk/pjsip.conf", 8)
sh("/etc/init.d/voice restart >/dev/null 2>&1; sleep 10; asterisk -rx 'pjsip show registrations' 2>&1", 22)
sh("asterisk -rx 'pjsip show contacts' 2>&1", 6)
ser.close()
