# ZWRT 云编译仓库 —— G100 恢复 SFP 光电 Combo 口

这是给 **中兴 ZXHN G100（ZX279132，vid=75，HW V1.0）** 的一键 GitHub Actions 云编译仓库，
用于在官方 `fxfall/ZWRT`（master 分支）代码基础上编译 **`zte_g100` 专属固件**，
把被刷成 G7615 profile 而失效的 **lan5 SFP 口（10G/2.5G/1G）** 恢复回来。

## 背景（为什么需要这个固件）

- 这台 G100 硬件 = **4×1G RJ45 + 1×光电 Combo 口**（lan5 = XMAC1/Uni-SerDes Lane1 经 TI
  HD3SS3212 mux 二选一：`SEL=LOW`→RTL8221B 2.5G 电口，`SEL=HIGH`→SFP cage）。
- 之前刷的是 **`zte_g7615` profile**（3×1G + 1×2.5G 电口），nppt 被配成 RTL8221B 电口
  （`phy-mode=2500base-x`），没有 SFP cage / i2c-gpio / mux 节点 → SFP 口不识别，
  且 `XMAC1 link down`。
- `zte_g100` 专属 DTS（`zx279132-zte-g100.dts`）已完整支持：
  - `&nppt { label="lan5"; phy-mode="10gbase-r"; sfp=<&sfp_port>; zte,sfp-optional; }`
  - `sfp_i2c`（i2c-gpio：SDA=gpio0.13 / SCL=gpio0.14）
  - `sfp_port`（sff,sfp：mod-def0=gpio1.11 / los=gpio3.2 / 2500mW）
  - HD3SS3212 mux GPIO hog：`bi-switch-en`=gpio1.13 output-low、`bi-switch-sel`=gpio1.14 output-high
  - SFP 电源 `pon-vcct-ctrl-sfp`=gpio3.0 output-high

## 仓库结构

```
.
├── configs/my.config          # 机型配置（zte_g100）
├── patches/
│   └── 750-net-zx279132-rtl8221b-2500basex-ratematch.patch   # ZX279132 RTL8221B rate-match（可选）
└── .github/workflows/
    └── build-zwrt.yml         # 云端编译 + 自动发 Releases 的工作流
```

## 一键使用步骤

1. **在 GitHub 新建一个仓库**（公开/私有均可），例如 `my-zwrt-g100`，把本目录原样推上去：
   ```
   git init
   git add .
   git commit -m "G100 SFP restore build"
   git remote add origin https://github.com/<你的用户名>/my-zwrt-g100.git
   git push -u origin main
   ```

2. **触发编译**：仓库页面 → `Actions` → `Build ZWRT Firmware` → `Run workflow`。
   - 首次编译约 **45–90 分钟**（装工具链 + 全量编译），二次编译有 ccache 缓存约 15–25 分钟。

3. **下载固件**：编译完成 → `Releases` 页面，下载两个文件：
   - `immortalwrt-*-zte-zx279133-zte_g100-initramfs.itb`（TFTP 内存引导，先验证）
   - `immortalwrt-*-zte-zx279133-zte_g100-squashfs-sysupgrade.bin`（持久化落盘）

4. **刷机**（见 `D:/workbuddy/g100-tftp/` 下的完整清单）：
   - 先 TFTP 引导 initramfs.itb，验证 `board_name=zte,g100`、`lan5`/SFP 出现、插 SFP 模块能识别。
   - 再 `sysupgrade -n` 刷入 squashfs-sysupgrade.bin 持久化。

## 说明

- 上游 `fxfall/ZWRT` 不提供预编译固件，用这套 workflow 自己编译最稳。
- 基类 `Device/zte-xgpon-onu` 已定义 `IMAGES := sysupgrade.bin`，故 zte_g100 会同时产出
  initramfs.itb 与 squashfs-sysupgrade.bin，可持久化落盘（16M kernel @0x01700000 + 469M UBI）。
- `750` 补丁对 SFP 口无影响，仅在将来切到 2.5G 电口（SEL=LOW）时修复 RTL8221B rate-match。
