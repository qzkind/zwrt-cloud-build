# -*- coding: utf-8 -*-
"""监控 ZWRT 云编译进度，编译完成后自动下载 sysupgrade 固件到本地 release/ 目录。"""
import json
import os
import subprocess
import time
import urllib.request

RUN_ID = "52966499856"
REPO = "qzkind/zwrt-cloud-build"
OUT_DIR = "D:/workbuddy/zwrt-cloud-build/release"
GH = "C:/Program Files/GitHub CLI/gh.exe"

def api(url):
    # 走 gh CLI 认证通道，避免未认证 60次/小时限流；网络抖动时重试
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

def download(url, dest):
    print("下载: %s -> %s" % (url, dest), flush=True)
    with urllib.request.urlopen(url, timeout=600) as r, open(dest, "wb") as f:
        total = 0
        while True:
            chunk = r.read(1024 * 256)
            if not chunk:
                break
            f.write(chunk)
            total += len(chunk)
            if total % (10 * 1024 * 1024) < 256 * 1024:
                print("  已下载 %.1f MB" % (total / 1024 / 1024), flush=True)
    print("下载完成: %s (%.1f MB)" % (dest, total / 1024 / 1024), flush=True)
    return total

os.makedirs(OUT_DIR, exist_ok=True)
print("开始监控 run #%s ..." % RUN_ID, flush=True)

while True:
    run = api("https://api.github.com/repos/%s/actions/runs/%s" % (REPO, RUN_ID))
    status = run["status"]
    conclusion = run.get("conclusion")
    print("[%s] status=%s conclusion=%s" % (time.strftime("%H:%M:%S"), status, conclusion), flush=True)

    if status == "completed":
        if conclusion == "success":
            print("=== 编译成功，查找最新 Release ===", flush=True)
            rels = api("https://api.github.com/repos/%s/releases?per_page=3" % REPO)
            target = None
            for r in rels:
                # 找本次 run 对应的 tag（含 commit sha）
                for a in r.get("assets", []):
                    if a["name"].endswith("-squashfs-sysupgrade.bin"):
                        target = (r["tag_name"], a)
                        break
                if target:
                    break
            if not target:
                print("未找到 sysupgrade 固件 asset", flush=True)
                break
            tag, asset = target
            dest = os.path.join(OUT_DIR, asset["name"])
            print("目标固件: %s (%d bytes)" % (asset["name"], asset["size"]), flush=True)
            download(asset["browser_download_url"], dest)
            # 同时下载 sha256sums
            for a in rels[0].get("assets", []):
                if a["name"] == "sha256sums":
                    sdest = os.path.join(OUT_DIR, "sha256sums.txt")
                    download(a["browser_download_url"], sdest)
                    break
            print("=== 固件已就绪: %s ===" % dest, flush=True)
            break
        else:
            print("=== 编译失败 (conclusion=%s) ===" % conclusion, flush=True)
            break

    time.sleep(120)
