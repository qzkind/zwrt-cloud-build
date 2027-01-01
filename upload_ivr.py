# -*- coding: utf-8 -*-
import base64, hashlib, serial, time, sys

PORT = "COM3"
BAUD = 115200

def upload_file(ser, local_path, remote_tmp, chunk=320, delay=0.045, tag="EOFB64"):
    data = open(local_path, "rb").read()
    md5 = hashlib.md5(data).hexdigest()
    b64 = base64.b64encode(data).decode()
    ser.reset_input_buffer()
    ser.write(("cat > %s <<'%s'\n" % (remote_tmp, tag)).encode())
    ser.flush()
    time.sleep(0.2)
    for i in range(0, len(b64), chunk):
        ser.write((b64[i:i+chunk] + "\n").encode())
        ser.flush()
        time.sleep(delay)
    ser.write(("%s\n" % tag).encode())
    ser.flush()
    time.sleep(1.0)
    ser.reset_input_buffer()
    # verify size
    ser.write(("wc -c %s; echo SZDONE\n" % remote_tmp).encode())
    time.sleep(1.0)
    out = ser.read(4000).decode("utf-8", "replace")
    print(out[-500:])
    return md5

def sh(ser, cmd, wait=2.0, marker="ZDONE"):
    ser.write(("\n" + cmd + "; echo " + marker + "\n").encode())
    ser.flush()
    out = b""
    t0 = time.time()
    while time.time() - t0 < wait:
        d = ser.read(8192)
        if d:
            out += d
            if marker.encode() in out:
                break
    txt = out.decode("utf-8", "replace")
    idx = txt.rfind(marker)
    if idx >= 0:
        txt = txt[:idx]
    print("### " + cmd)
    print(txt.strip())
    print()
    return txt

def main():
    ser = serial.Serial(PORT, BAUD, timeout=0.5)
    ser.write(b"\n")
    time.sleep(0.3)
    ser.write(b"\x03")
    time.sleep(0.4)
    ser.reset_input_buffer()
    ser.write(b"stty -echo\n")
    time.sleep(0.3)

    # 1) upload SLN
    md5_sln = upload_file(ser, r"D:/workbuddy/zwrt-cloud-build/voice-assets/ivr-greeting.sln", "/tmp/ivr.b64")
    print("local sln md5:", md5_sln)

    # 2) upload updated init script
    md5_voice = upload_file(ser, r"D:/workbuddy/zwrt-cloud-build/files/etc/init.d/voice", "/tmp/voice.b64")
    print("local voice md5:", md5_voice)

    # decode and place
    sh(ser, "openssl base64 -d -in /tmp/ivr.b64 -out /tmp/ivr.sln && md5sum /tmp/ivr.sln", 4)
    sh(ser, "openssl base64 -d -in /tmp/voice.b64 -out /tmp/voice.new && md5sum /tmp/voice.new", 4)
    sh(ser, "mkdir -p /usr/share/asterisk/sounds/custom /usr/share/asterisk/sounds/en/custom /overlay/voice && cp /tmp/ivr.sln /usr/share/asterisk/sounds/custom/ivr-greeting.sln && cp /tmp/ivr.sln /usr/share/asterisk/sounds/en/custom/ivr-greeting.sln && cp /tmp/ivr.sln /overlay/voice/ivr-greeting.sln && ls -la /usr/share/asterisk/sounds/custom /usr/share/asterisk/sounds/en/custom /overlay/voice", 4)
    sh(ser, "cp /tmp/voice.new /etc/init.d/voice && chmod +x /etc/init.d/voice && md5sum /etc/init.d/voice", 4)

    # regenerate config and verify
    sh(ser, "/etc/init.d/voice gen_config 2>&1 | tail -2", 10)
    sh(ser, "sed -n '/^\\[ivr\\]/,/^\\[from-601\\]/p' /etc/asterisk/extensions.conf | head -45", 5)
    sh(ser, "/etc/init.d/voice restart >/dev/null 2>&1; sleep 8; echo restarted", 16)
    sh(ser, "asterisk -rx 'pjsip show registrations' 2>&1 | grep -E 'ims-line1|Registered'", 8)
    sh(ser, "tail -4 /var/log/asterisk/messages.log", 6)

    ser.write(b"stty echo\n")
    time.sleep(0.3)
    ser.close()
    print("[done]")

if __name__ == "__main__":
    main()
