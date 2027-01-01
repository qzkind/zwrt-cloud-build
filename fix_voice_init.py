# -*- coding: utf-8 -*-
import sys
sys.path.insert(0, r"D:/workbuddy/zwrt-cloud-build")
from serlib import Sh

s = Sh()
# 1. 恢复原始 init 脚本
s.run("cp /tmp/voice.init.bak /etc/init.d/voice && chmod 755 /etc/init.d/voice && echo restored", 6)
# 2. 用单引号包住 sed 表达式，${proxy}/${srvport} 由设备端 shell 原样写入脚本文件
sed = r"""sed -i 's|^server_uri=sip:.*|server_uri=sip:${proxy}:${srvport}|; s|^contact=sip:.*|contact=sip:${proxy}:${srvport}|' /etc/init.d/voice && grep -n 'server_uri=\|^contact=' /etc/init.d/voice"""
s.run(sed, 6)
# 3. 重新生成配置并检查
s.run("/etc/init.d/voice gen_config 2>&1 | tail -2", 8)
s.run("grep -n 'server_uri=\\|^contact=' /etc/asterisk/pjsip.conf", 6)
# 4. 重启语音并验证注册
s.run("/etc/init.d/voice restart >/dev/null 2>&1; sleep 10; echo restarted", 18)
s.run("asterisk -rx 'pjsip show registrations'", 8)
s.run("/etc/init.d/voice srv_status 2>&1", 10)
s.close()
