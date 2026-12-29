// ============================================================================
// 网络压力诊断 - 连接数压力测试引擎 (ucode)
// 用途: 并发建立 TCP 连接并保持, 探测运营商 NAT/CGNAT 的真实连接数上限
// 单位约定: time() 返回秒(浮点); poll/connect 超时参数为毫秒
// 用法:
//   ucode conn_test.uc single <ip> <port> <count> <settle_s>
//   ucode conn_test.uc stress <ip> <port> <start> <step_up> <step_down> <max> <settle_s>
// 输出协议(用于后台运行 + 状态轮询):
//   每轮输出一行:  STEP {"n":..,"ok":..,"fail":..,"full":..,"elapsed":..}
//   结束输出一行:  DONE {"final":..,"upper":..,"elapsed":..,"steps":[..]}
// ============================================================================
let socket = require("socket");

// 单轮: 同时打开 count 个非阻塞连接并保持, 分批 poll 结算, 统计建立/失败
function round(ip, port, count, settle_s) {
  let t0 = time();
  let socks = [];
  // 1) 快速并发打开所有 socket (SYN 并发发出)
  for (let i = 0; i < count; i++) {
    let s = socket.create(socket.AF_INET, socket.SOCK_STREAM | socket.SOCK_NONBLOCK, 0);
    if (!s)
      break;
    s.connect(ip, port);
    push(socks, s);
  }
  let opened = length(socks);

  // 2) 分批结算: POLLOUT=建立成功, POLLERR/HUP/NVAL=失败, rev=0=尚未决(继续等)
  let flags = socket.POLLOUT | socket.POLLERR | socket.POLLHUP | socket.POLLNVAL;
  let ok = 0, fail = 0;
  let BATCH = 2000;
  for (let b = 0; b * BATCH < opened; b++) {
    let lo = b * BATCH;
    let hi = (lo + BATCH < opened) ? lo + BATCH : opened;
    let und = [];
    for (let i = lo; i < hi; i++)
      push(und, socks[i]);
    let deadline = time() + settle_s;
    while (length(und) > 0 && time() < deadline) {
      let args = [250];
      for (let i = 0; i < length(und); i++)
        push(args, [und[i], flags]);
      let ev = socket.poll(...args);
      let still = [];
      if (ev) {
        for (let i = 0; i < length(ev); i++) {
          let rev = ev[i][1];
          if (rev & socket.POLLOUT) ok++;
          else if (rev & (socket.POLLERR | socket.POLLHUP | socket.POLLNVAL)) fail++;
          else push(still, ev[i][0]);
        }
      } else {
        still = und;
      }
      und = still;
    }
    // 到截止时间仍未决 = 超时失败(SYN 被丢弃)
    fail += length(und);
  }

  // 3) 全部关闭释放
  for (let i = 0; i < opened; i++)
    socks[i].close();

  return { opened: opened, ok: ok, fail: fail, elapsed: time() - t0 };
}

function single(ip, port, count, settle_s) {
  let r = round(ip, port, count, settle_s);
  printf("DONE %J\n", { target: ip + ":" + port, count: count, ok: r.ok, fail: r.fail,
    opened: r.opened, full: (r.ok == count), elapsed: r.elapsed });
}

function stress(ip, port, start, step_up, step_down, max, settle_s) {
  let steps = [];
  let phase = "climb";
  let n = start;
  let last_ok = 0;
  let upper = -1;
  let guard = 0;
  let t0 = time();

  while (guard < 80 && n > 0) {
    guard++;
    if (n > max) break;

    let r = round(ip, port, n, settle_s);
    let full = (r.ok == n);
    push(steps, { n: n, ok: r.ok, fail: r.fail, full: full, elapsed: r.elapsed });
    printf("STEP %J\n", { n: n, ok: r.ok, fail: r.fail, full: full, elapsed: r.elapsed });

    if (full) {
      last_ok = n;
      if (phase == "refine") {
        break; // 下降后首次全成功 = 已收敛
      }
      n += step_up;
    } else {
      if (upper < 0) upper = n; // 记录首次失败点(上界)
      phase = "refine";
      n -= step_down;
      if (n <= last_ok) {
        break; // 已回到成功端
      }
    }
  }

  let final = last_ok;
  printf("DONE %J\n", { target: ip + ":" + port, start: start, step_up: step_up,
    step_down: step_down, max: max, final: final, upper: (upper > 0 ? upper : final),
    elapsed: time() - t0, steps: steps });
}

let mode = ARGV[0];
if (mode == "single") {
  let ip = ARGV[1], port = int(ARGV[2]), count = int(ARGV[3]);
  let settle_s = int(ARGV[4] || 3);
  single(ip, port, count, settle_s);
} else if (mode == "stress") {
  let ip = ARGV[1], port = int(ARGV[2]);
  let start = int(ARGV[3] || 2000), step_up = int(ARGV[4] || 500);
  let step_down = int(ARGV[5] || 100), max = int(ARGV[6] || 30000);
  let settle_s = int(ARGV[7] || 3);
  stress(ip, port, start, step_up, step_down, max, settle_s);
} else {
  printf("DONE %J\n", { error: "unknown mode: " + mode });
}
