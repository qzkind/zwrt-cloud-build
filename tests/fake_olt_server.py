# -*- coding: utf-8 -*-
# 模拟中兴 ZXAN C320 telnet 服务(用于 olt-mgr 端到端测试)
import socket, threading, time

def handle(conn):
    f = conn.makefile('rb', buffering=0)
    out = lambda s: conn.sendall(s.encode('utf-8'))
    time.sleep(0.3)
    out("Welcome to ZXA10\r\n")
    out("Username:")
    u = f.readline().decode().strip()
    out("Password:")
    p = f.readline().decode().strip()
    if u != 'admin' or p != 'admin123':
        out("% login failed\r\n"); conn.close(); return
    time.sleep(0.5)
    out("ZXAN#")
    while True:
        line = f.readline()
        if not line:
            break
        cmd = line.decode(errors='replace').strip()
        out(cmd + "\r\n")  # 回显
        time.sleep(0.2)
        if cmd == "terminal length 0":
            out("ZXAN#")
        elif cmd == "show version":
            out("ZXA10 C320 Software, Version V2.1.1P1N2\r\nCopyright (c) ZTE\r\nZXAN#")
        elif cmd.startswith("show gpon onu uncfg"):
            out("OnuIndex                       Admin State  ONU State   serial number\r\n")
            out("gpon-onu_1/2/1:1               enable       unconfig    ZTEG10000001\r\n")
            out("gpon-onu_1/2/1:2               enable       unconfig    ZTEG10000002\r\nZXAN#")
        elif cmd.startswith("show gpon onu state"):
            out("OnuIndex                Admin State  ONU State\r\n")
            out("gpon-onu_1/2/1:1        enable       working\r\nZXAN#")
        elif cmd.startswith("show pon power"):
            out("ONU 1/2/1:1 : Rx Power -22.35 dbm\r\nZXAN#")
        elif cmd:
            out("%% invalid input\r\nZXAN#")

srv = socket.socket()
srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
srv.bind(('0.0.0.0', 12323))
srv.listen(5)
print("FAKE ZXAN OLT listening on :12323", flush=True)
while True:
    conn, addr = srv.accept()
    threading.Thread(target=handle, args=(conn,), daemon=True).start()
