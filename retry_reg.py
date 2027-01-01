# -*- coding: utf-8 -*-
import sys, time
sys.path.insert(0, r'D:/workbuddy/zwrt-cloud-build')
from serlib import Sh

s = Sh()
for i in range(12):
    time.sleep(300)  # 5 min
    s.run("asterisk -rx 'pjsip send register ims-line1' 2>&1", 5)
    time.sleep(4)
    out = s.run("asterisk -rx 'pjsip show registrations' 2>&1 | grep -E 'ims-line1'", 8)
    print("=== attempt", i+1, time.strftime("%H:%M:%S"), "===", flush=True)
    print(out, flush=True)
    if "Registered" in out and "Rejected" not in out:
        print("REGISTERED_OK", flush=True)
        break
s.close()
