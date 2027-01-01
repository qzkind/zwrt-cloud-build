# -*- coding: utf-8 -*-
"""解析 712 补丁，计算 rtl822x_zte_config_init 在新文件中的行号，辅助重生成 750 补丁。"""
import sys

patch = open('712_upstream.patch', encoding='utf-8').read().splitlines()

# 找 hunk 头行
hunks = []
for i, line in enumerate(patch):
    if line.startswith('@@'):
        hunks.append((i, line))

print("hunks:", [(i, l) for i, l in hunks])
print()

# hunk 3 是 @@ -2096,14 +2098,499 @@ （第 22 行，index 21）
hunk3_idx = None
for i, l in hunks:
    if '-2096,14' in l:
        hunk3_idx = i

assert hunk3_idx is not None, "未找到 hunk3"
new_start = int(patch[hunk3_idx].split('+')[1].split(',')[0])
print("hunk3 起始行: patch 第 %d 行, 新文件起始 %d" % (hunk3_idx + 1, new_start))

new_line = new_start
captured = []  # (new_line, content)

for idx in range(hunk3_idx + 1, len(patch)):
    line = patch[idx]
    if line.startswith('@@'):
        break
    if line.startswith('+'):
        captured.append((new_line, line[1:]))
        new_line += 1
    elif line.startswith('-'):
        pass  # 删除行，新文件无
    elif line.startswith(' '):
        captured.append((new_line, line[1:]))
        new_line += 1
    elif line == '\\ No newline at end of file':
        pass
    elif line.startswith('---') or line.startswith('+++'):
        continue
    else:
        # 空行或文件头
        continue

# 打印关键行
print("=== rtl822x_zte_config_init 相关行 ===")
for nl, content in captured:
    if 'rtl822x_zte_config_init' in content or 'set_serdes_option_mode' in content or 'On ZTE ZX279132' in content or 'if (is_zte &&' in content or 'return 0' in content or 'static int rtl822x_config_init' in content:
        print("%6d: %s" % (nl, content))

# 找插入点：set_serdes_option_mode 调用后的行
print()
print("=== 插入点上下文（set_serdes_option_mode 调用附近）===")
for i, (nl, content) in enumerate(captured):
    if 'ret = rtl822x_set_serdes_option_mode' in content:
        for j in range(max(0, i-1), min(len(captured), i+8)):
            print("%6d: %s" % (captured[j][0], captured[j][1]))
        break
