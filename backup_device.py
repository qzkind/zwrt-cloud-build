# -*- coding: utf-8 -*-
"""刷机前备份设备配置：/etc/config 全部 + voice.key 密钥 + 关键文件。"""
import paramiko
import os
import time

HOST = '18.18.18.1'
USER = 'root'
PASS = 'admin1234'
OUT = 'D:/workbuddy/zwrt-cloud-build/backup-pre-upgrade'
os.makedirs(OUT, exist_ok=True)

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(HOST, username=USER, password=PASS, timeout=15)
print("[ssh ok]", flush=True)

def run(cmd, timeout=60):
    stdin, stdout, stderr = c.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode('utf-8', 'replace')
    err = stderr.read().decode('utf-8', 'replace')
    return out, err

# 1. 设备上打包 /etc/config 和 voice.key
out, err = run('mkdir -p /tmp/preupg && cp -a /etc/config /tmp/preupg/ && '
               'cp /etc/voice.key /tmp/preupg/voice.key 2>/dev/null; '
               'cp /etc/config_voice_backup* /tmp/preupg/ 2>/dev/null; '
               'tar czf /tmp/preupg-backup.tar.gz -C /tmp/preupg . && ls -lh /tmp/preupg-backup.tar.gz')
print("打包结果:", out, err, flush=True)

# 2. 下载到本地
sftp = c.open_sftp()
local_tar = os.path.join(OUT, 'config-backup.tar.gz')
sftp.get('/tmp/preupg-backup.tar.gz', local_tar)
print("已下载备份: %s (%d bytes)" % (local_tar, os.path.getsize(local_tar)), flush=True)

# 3. 额外导出关键 UCI 纯文本（便于人工查看/对比）
for section in ['voice', 'ports', 'network', 'pon', 'system', 'firewall', 'dhcp']:
    out, err = run('uci export %s 2>/dev/null' % section)
    if out.strip():
        with open(os.path.join(OUT, 'uci-%s.txt' % section), 'w', encoding='utf-8') as f:
            f.write(out)
        print("已导出 uci-%s.txt (%d bytes)" % (section, len(out)), flush=True)

# 4. 记录当前固件版本和语音状态
out, err = run('cat /etc/openwrt_release 2>/dev/null; echo ---; /etc/init.d/voice srv_status 2>/dev/null | head -c 500')
print("=== 当前固件/语音状态 ===")
print(out, flush=True)

sftp.close()
c.close()
print("[done]", flush=True)
