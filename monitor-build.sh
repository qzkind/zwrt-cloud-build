#!/bin/bash
# 监控 G100 全功能版编译 run#3，完成后自动下载产物并校验 sha256
set -u
TOKEN=$(cat /d/workbuddy/tools/gh/token.txt | tr -d '\r\n')
RUN_ID=52223366325
API="https://api.github.com/repos/qzkind/zwrt-cloud-build/actions/runs/$RUN_ID"
OUT=/d/workbuddy/firmware
mkdir -p "$OUT"

echo "=== 开始监控 run#3 (id=$RUN_ID) ==="
for i in $(seq 1 90); do
  ST=$(curl -s -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" "$API")
  STATUS=$(echo "$ST" | python -c "import json,sys; d=json.load(sys.stdin); print(d.get('status','?'))" 2>/dev/null)
  CONCL=$(echo "$ST" | python -c "import json,sys; d=json.load(sys.stdin); print(d.get('conclusion') or '')" 2>/dev/null)
  echo "[$(date +%H:%M:%S)] check#$i status=$STATUS concl=$CONCL"
  if [ "$STATUS" = "completed" ]; then
    break
  fi
  sleep 240
done

echo ""
echo "=== 编译结束: status=$STATUS concl=$CONCL ==="

if [ "$CONCL" = "success" ]; then
  echo "=== 查询最新 Release 并下载产物 ==="
  REL=$(curl -s -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" \
        "https://api.github.com/repos/qzkind/zwrt-cloud-build/releases/latest")
  TAG=$(echo "$REL" | python -c "import json,sys; print(json.load(sys.stdin).get('tag_name',''))" 2>/dev/null)
  echo "tag=$TAG"
  BASE="https://github.com/qzkind/zwrt-cloud-build/releases/download/$TAG"
  cd "$OUT"
  for f in sha256sums zwrt-zte-zx279132-zte_g100-initramfs.itb zwrt-zte-zx279132-zte_g100-squashfs-sysupgrade.bin; do
    curl -sL -H "Authorization: token $TOKEN" -o "$f" "$BASE/$f"
    echo "  downloaded $f ($(stat -c%s "$f" 2>/dev/null) B)"
  done
  echo ""
  echo "=== sha256 校验 ==="
  cd "$OUT"
  grep -E "initramfs|sysupgrade" sha256sums > /tmp/expect.sha
  sha256sum zwrt-zte-zx279132-zte_g100-initramfs.itb zwrt-zte-zx279132-zte_g100-squashfs-sysupgrade.bin > /tmp/actual.sha
  echo "--- 期望 ---"; cat /tmp/expect.sha
  echo "--- 实测 ---"; cat /tmp/actual.sha
  if diff <(sort /tmp/expect.sha) <(sort /tmp/actual.sha) >/dev/null 2>&1; then
    echo ">>> 校验通过，全功能版产物已就位 <<<"
  else
    echo ">>> 校验不一致，请人工核对 <<<"
  fi
else
  echo "=== 编译失败，下载日志 ==="
  curl -s -H "Authorization: token $TOKEN" -H "Accept: application/vnd.github+json" \
    "https://api.github.com/repos/qzkind/zwrt-cloud-build/actions/runs/$RUN_ID/logs" \
    -L -o /d/workbuddy/tools/gh/build-fail2.log
  echo "日志已存 /d/workbuddy/tools/gh/build-fail2.log ($(stat -c%s /d/workbuddy/tools/gh/build-fail2.log 2>/dev/null) B)"
  grep -nE "Error|error:|Patch failed|failed to build|Unknown package|No rule to make" /d/workbuddy/tools/gh/build-fail2.log | tail -40
fi
