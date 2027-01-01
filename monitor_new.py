# -*- coding: utf-8 -*-
"""监控本次云编译 run 53081923979；完成后定位正确 Release 并列出 g100 固件资产。"""
import json
import os
import subprocess
import time
import urllib.request

RUN_ID = "53086217786"
REPO = "qzkind/zwrt-cloud-build"
OUT_DIR = "D:/workbuddy/zwrt-cloud-build/release_new"
GH = "C:/Program Files/GitHub CLI/gh.exe"


def api(url):
    path = url.split("api.github.com/", 1)[-1]
    last_err = None
    for attempt in range(8):
        try:
            out = subprocess.check_output([GH, "api", path], timeout=60, stderr=subprocess.DEVNULL)
            return json.loads(out.decode("utf-8"))
        except Exception as e:
            last_err = e
            print("  [api 重试 %d] %s" % (attempt + 1, e), flush=True)
            time.sleep(10 + attempt * 5)
    raise last_err


os.makedirs(OUT_DIR, exist_ok=True)
print("开始监控 run #%s ..." % RUN_ID, flush=True)

while True:
    run = api("https://api.github.com/repos/%s/actions/runs/%s" % (REPO, RUN_ID))
    status = run["status"]
    conclusion = run.get("conclusion")
    print("[%s] status=%s conclusion=%s" % (time.strftime("%H:%M:%S"), status, conclusion), flush=True)

    if status == "completed":
        if conclusion == "success":
            print("=== 编译成功，查找本次 Release ===", flush=True)
            rels = api("https://api.github.com/repos/%s/releases?per_page=5" % REPO)
            target = None
            for r in rels:
                names = [a["name"] for a in r.get("assets", [])]
                if any("zx279132-zte_g100-squashfs-sysupgrade.bin" in n for n in names):
                    target = r
                    break
            if not target:
                print("未找到包含 g100 sysupgrade 固件的 Release", flush=True)
                break
            tag = target["tag_name"]
            print("目标 Release: %s" % tag, flush=True)
            info = {"tag": tag, "assets": []}
            for a in target["assets"]:
                print("  asset: %s  %d bytes  %s" % (a["name"], a["size"], a["created_at"]), flush=True)
                info["assets"].append({"name": a["name"], "size": a["size"],
                                       "url": a["browser_download_url"]})
            json.dump(info, open(os.path.join(OUT_DIR, "release_info.json"), "w"), indent=2)
            print("=== 目标固件: %s ===" % tag, flush=True)
            break
        else:
            print("=== 编译失败 (conclusion=%s) ===" % conclusion, flush=True)
            break

    time.sleep(90)
