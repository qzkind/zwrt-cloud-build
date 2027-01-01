# -*- coding: utf-8 -*-
"""生成适配上游 NNP 驱动的 751 补丁，并用系统 patch 做 dry-run 验证。"""
import subprocess
import os
import tempfile

src = open('nnp_xmac_upstream.c', encoding='utf-8').read().splitlines()

start = next(i for i, l in enumerate(src) if l.startswith('static int nnp_xpcs_10gbaser_setup'))
decl_i = next(i for i in range(start, start + 30) if src[i].strip() == 'int ctrl, ret;')
is132_i = next(i for i in range(decl_i, decl_i + 80) if 'if (priv->is_zx279132)' in src[i])

# 插入块（在 is132_i 之前插入，含前后空行），共 28 行
insert = [
    '',
    '\t/*',
    '\t * Wait for XPCS PSEQ_STATE == Power-Good (4) after deasserting',
    '\t * LPOWER (DW XPCS chapter 6 mode-switch step 1, mirrored by the',
    '\t * 2500BASE-X / 1000BASE-X quirks). Without this the 10GBASE-R PMA',
    '\t * never finishes power-up and NPPT_GLB_LINK_STATUS (0x84) BIT(1)',
    '\t * stays 0.',
    '\t */',
    '\t(void)read_poll_timeout(nnp_xpcs_read, val,',
    '\t\t\t  val < 0 ||',
    '\t\t\t  FIELD_GET(NNP_XPCS_PSEQ_MASK, (u32)val) ==',
    '\t\t\t  NNP_XPCS_PSEQ_IDLE,',
    '\t\t\t  859, 20000, false, priv, MDIO_MMD_PCS,',
    '\t\t\t  NNP_XPCS_VR_XS_PCS_DIG_STS);',
    '\tif (val < 0)',
    '\t\treturn val;',
    '',
    '\t/*',
    '\t * Select the 10G line rate. The sub-10G quirks clear PMAPMD',
    '\t * SPEED_SEL (BIT(13)); 10GBASE-R must set it so the PMA trains at',
    '\t * 10.3125G instead of the 2.5G/1G default.',
    '\t */',
    '\tret = nnp_xpcs_modify(priv, MDIO_MMD_PMAPMD, MII_BMCR,',
    '\t\t\t      NNP_XPCS_SPEED_SEL,',
    '\t\t\t      NNP_XPCS_SPEED_SEL);',
    '\tif (ret)',
    '\t\treturn ret;',
    '',
]
assert len(insert) == 28, len(insert)

# 构造补丁 body（1-based 行号）
# 源文件 0-based 索引 -> 1-based 行号
L = lambda idx: idx + 1

hunk1 = ['@@ -%d,5 +%d,5 @@ static int nnp_xpcs_10gbaser_setup(struct nnp_priv *priv)' % (L(decl_i), L(decl_i))]
hunk1 += ['-\tint ctrl, ret;']
hunk1 += ['+\tint ctrl, val, ret;']
hunk1 += [' ' + src[decl_i + 1]]   # 空行 (context)
hunk1 += [' ' + src[decl_i + 2]]   # ret = nnp_xpcs_wait_reset(priv);
hunk1 += [' ' + src[decl_i + 3]]   # if (ret)
hunk1 += [' ' + src[decl_i + 4]]   # return ret;

# hunk2: 前 context = is132_i-3, is132_i-2, is132_i-1 (即 408,409,410)
hunk2_start = is132_i - 3
hunk2 = ['@@ -%d,6 +%d,34 @@ static int nnp_xpcs_10gbaser_setup(struct nnp_priv *priv)' % (L(hunk2_start), L(hunk2_start))]
for j in range(hunk2_start, is132_i):
    hunk2.append(' ' + src[j])          # 前 3 行 context
for il in insert:
    hunk2.append('+' + il)              # 插入块（含空行 -> '+ ' 形式）
for j in range(is132_i, is132_i + 3):
    hunk2.append(' ' + src[j])          # 后 3 行 context

body = [
    'From: WorkBuddy <dev@zte-openwrt.local>',
    'Subject: [PATCH] net: nnp: complete 10GBASE-R XPCS PMA power-up on ZX279132 G100',
    '',
    'ZXHN G100 (ZX279132) LAN5 SFP+ 10GBASE-R link fails to establish PCS',
    'sync: Uni-SerDes Lane1 CDR locks (status 0x5, ZX279132_UNI_SERDES_READY)',
    'and the RX word gives block lock, but the XPCS1 10GBASE-R PMA never',
    'finishes power-up, so NPPT_GLB_LINK_STATUS (0x84) BIT(1) stays 0 and',
    'XMAC1 reports link down.',
    '',
    'nnp_xpcs_10gbaser_setup() stops right after the LPOWER cycle. It misses',
    'the two steps that the correctly-linking 2500BASE-X / 1000BASE-X quirks',
    'both perform:',
    '',
    '1. wait for VR_XS_PCS_DIG_STS (3.0x8010) PSEQ_STATE == Power-Good (4),',
    '   which is DW XPCS "chapter 6" mode-switch step 1 and is required after',
    '   deasserting LPOWER for the PMA to finish power-up;',
    '2. set PMAPMD SPEED_SEL (BIT(13)) so the PMA trains at 10.3125G instead',
    '   of the 2.5G/1G default (the sub-10G quirks clear this exact bit).',
    '',
    'Add both after the LPOWER cycle. The ZX279132 bypass-shortcut branch is',
    'preserved unchanged.',
    '',
    'Signed-off-by: WorkBuddy <dev@zte-openwrt.local>',
    '---',
    '--- a/package/kernel/nnp/src/nnp_xmac.c',
    '+++ b/package/kernel/nnp/src/nnp_xmac.c',
] + hunk1 + hunk2

patch_text = '\n'.join(body) + '\n'

# 写临时补丁并用 patch --dry-run 验证
with tempfile.TemporaryDirectory() as td:
    os.makedirs(os.path.join(td, 'package', 'kernel', 'nnp', 'src'))
    target = os.path.join(td, 'package', 'kernel', 'nnp', 'src', 'nnp_xmac.c')
    with open(target, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(src) + '\n')
    patch_file = os.path.join(td, '751.patch')
    with open(patch_file, 'w', encoding='utf-8', newline='\n') as f:
        f.write(patch_text)

    r = subprocess.run(['patch', '-p1', '--dry-run', '-s', '-i', patch_file],
                       cwd=td, capture_output=True, text=True)
    print('patch --dry-run 返回码:', r.returncode)
    print('stdout:', r.stdout.strip())
    print('stderr:', r.stderr.strip())
    ok = (r.returncode == 0)
    if ok:
        # 应用成功后写正式补丁文件
        with open('patches/751-net-zx279133-10gbaser-xpcs-pseq-speed10g.patch',
                  'w', encoding='utf-8', newline='\n') as f:
            f.write(patch_text)
        print('>>> 验证通过，补丁已写入 patches/751-net-zx279133-10gbaser-xpcs-pseq-speed10g.patch')
    else:
        print('>>> 验证失败，未写入')
