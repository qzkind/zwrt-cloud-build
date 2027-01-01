# -*- coding: utf-8 -*-
import base64, hashlib, serial, time
ser = serial.Serial("COM3", 115200, timeout=0.5)
ser.write(b"\r\n"); time.sleep(0.6); ser.reset_input_buffer()
def upload(local_path, remote_tmp, chunk=320, delay=0.05, tag="EOFB64"):
    data = open(local_path, "rb").read(); md5 = hashlib.md5(data).hexdigest()
    b64 = base64.b64encode(data).decode()
    ser.reset_input_buffer(); ser.write(("cat > %s <<'%s'\r\n" % (remote_tmp, tag)).encode()); ser.flush(); time.sleep(0.3)
    for i in range(0, len(b64), chunk):
        ser.write((b64[i:i+chunk] + "\r\n").encode()); ser.flush(); time.sleep(delay)
    ser.write(("%s\r\n" % tag).encode()); ser.flush(); time.sleep(2.0); ser.reset_input_buffer()
    return md5
def sh(cmd, wait=8.0, mark="MKXX"):
    ser.reset_input_buffer(); ser.write(("\r\n" + cmd + "; echo " + mark + "\r\n").encode()); ser.flush()
    out=b""; t0=time.time()
    while time.time()-t0 < wait:
        d=ser.read(8192)
        if d:
            out+=d
            if mark.encode() in out: break
    t=out.decode("utf-8","replace"); i=t.rfind(mark)
    if i>=0: t=t[:i]
    print("###", cmd); print(t.strip()[-1200:]); print()
md5=upload(r"D:/workbuddy/zwrt-cloud-build/files/etc/init.d/voice", "/tmp/voice.b64")
print("local md5:", md5)
sh("openssl base64 -d -in /tmp/voice.b64 -out /tmp/voice.new && md5sum /tmp/voice.new", 8)
sh("cp /tmp/voice.new /etc/init.d/voice && chmod +x /etc/init.d/voice && md5sum /etc/init.d/voice", 8)
ser.close()
