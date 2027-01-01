# -*- coding: utf-8 -*-
"""精确对比旧 750 补丁上下文 与 新版 712 补丁对应区域，找出失败原因。"""

# 读取旧 750 补丁的 hunk 部分（从 @@ 开始）
old_lines = open('patches/750-net-zx279132-rtl8221b-2500basex-ratematch.patch', encoding='utf-8').read().splitlines()
# 提取 hunk 内容（@@ 之后）
old_hunk = []
in_hunk = False
for l in old_lines:
    if l.startswith('@@'):
        in_hunk = True
        continue
    if in_hunk:
        old_hunk.append(l)

# 解析旧 hunk：上下文行(空格开头)和新增行(+开头)
old_ctx = []  # (type, content) type: 'ctx' or 'add'
for l in old_hunk:
    if l.startswith('+'):
        old_ctx.append(('add', l[1:]))
    elif l.startswith('-'):
        old_ctx.append(('del', l[1:]))
    elif l.startswith(' '):
        old_ctx.append(('ctx', l[1:]))
    else:
        old_ctx.append(('other', l))

# 读取新版 712 补丁
new_patch = open('712_upstream.patch', encoding='utf-8').read().splitlines()

# 找到 hunk3 (@@ -2096,14 +2098,499 @@)
h3_idx = None
for i, l in enumerate(new_patch):
    if l.startswith('@@') and '-2096,14' in l:
        h3_idx = i
        break

new_start = int(new_patch[h3_idx].split('+')[1].split(',')[0])
new_line = new_start
new_map = {}  # new_line -> content
for idx in range(h3_idx + 1, len(new_patch)):
    l = new_patch[idx]
    if l.startswith('@@'):
        break
    if l.startswith('+'):
        new_map[new_line] = l[1:]
        new_line += 1
    elif l.startswith('-'):
        pass
    elif l.startswith(' '):
        new_map[new_line] = l[1:]
        new_line += 1

# 定位新版 2537 行（rtl822x_set_serdes_option_mode 调用）
# 旧 hunk 从 2537 行开始
base = 2537
print("=== 逐行对比（旧750上下文 vs 新版712 2537行起）===")
mismatch = 0
for i, (typ, content) in enumerate(old_ctx):
    old_lineno = base + i  # 注意：这里 i 是索引，但新增行也占位置
    # 重新计算：上下文行才对应真实行号
    pass

# 更准确：遍历 old_ctx，维护一个"新文件行号游标"，只有 ctx 行才推进新文件行号
cursor = base
for i, (typ, content) in enumerate(old_ctx):
    if typ == 'ctx':
        new_content = new_map.get(cursor, '<MISSING>')
        if new_content != content:
            mismatch += 1
            print("[%d] 旧行 %d: %r" % (i, cursor, content))
            print("     新版 %d: %r" % (cursor, new_content))
        cursor += 1
    elif typ == 'add':
        # 新增行，新文件里应该没有（这是我们要插入的）
        pass

print()
print("上下文行不匹配数量: %d" % mismatch)
if mismatch == 0:
    print(">>> 上下文完全匹配！说明问题在别处。")
