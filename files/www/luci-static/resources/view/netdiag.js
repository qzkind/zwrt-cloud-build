'use strict';
'require form';
'require fs';
'require ui';
'require view';

return view.extend({
	_svc: '/etc/init.d/netdiag',

	// 爱快风格主题变量 (深蓝科技风, 与原 LuCI 区分)
	_theme: {
		bg: '#0d1526',
		bgCard: '#16233f',
		bgCard2: '#1b2b4d',
		border: '#2b3d63',
		text: '#e6ecff',
		muted: '#8fa3c8',
		accent: '#2f7bff',
		accent2: '#00c2ff',
		ok: '#2ee6a6',
		warn: '#ffb547',
		err: '#ff5b6a'
	},

	load() {
		return L.resolveDefault(fs.exec_direct(this._svc, ['conn_stats'], 'json'), {});
	},

	_css() {
		return [
			'.netdiag-wrap{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:18px;background:linear-gradient(160deg,#0b1322 0%,#0e1a33 100%);border-radius:12px;color:' + this._theme.text + ';min-height:100vh}',
			'.netdiag-head{display:flex;align-items:center;gap:14px;padding:4px 2px 18px}',
			'.netdiag-logo{width:44px;height:44px;border-radius:10px;background:linear-gradient(135deg,' + this._theme.accent + ',' + this._theme.accent2 + ');display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#fff;box-shadow:0 4px 18px rgba(47,123,255,.45)}',
			'.netdiag-title{font-size:20px;font-weight:700;letter-spacing:.5px}',
			'.netdiag-sub{font-size:12px;color:' + this._theme.muted + ';margin-top:2px}',
			'.netdiag-card{background:' + this._theme.bgCard + ';border:1px solid ' + this._theme.border + ';border-radius:12px;padding:16px;margin-bottom:16px}',
			'.netdiag-card h3{margin:0 0 14px;font-size:14px;font-weight:600;color:' + this._theme.text + ';display:flex;align-items:center;gap:8px}',
			'.netdiag-card h3::before{content:"";width:4px;height:14px;border-radius:2px;background:linear-gradient(' + this._theme.accent + ',' + this._theme.accent2 + ')}',
			'.netdiag-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}',
			'.netdiag-field label{display:block;font-size:12px;color:' + this._theme.muted + ';margin-bottom:6px}',
			'.netdiag-field input{width:100%;box-sizing:border-box;background:' + this._theme.bgCard2 + ';border:1px solid ' + this._theme.border + ';border-radius:8px;color:' + this._theme.text + ';padding:9px 10px;font-size:14px;outline:none}',
			'.netdiag-field input:focus{border-color:' + this._theme.accent + ';box-shadow:0 0 0 3px rgba(47,123,255,.2)}',
			'.netdiag-btn{display:inline-flex;align-items:center;gap:6px;padding:10px 20px;border-radius:9px;font-size:14px;font-weight:600;cursor:pointer;border:none;transition:.15s}',
			'.netdiag-btn:disabled{opacity:.45;cursor:not-allowed}',
			'.netdiag-btn-start{background:linear-gradient(135deg,' + this._theme.accent + ',' + this._theme.accent2 + ');color:#fff;box-shadow:0 4px 16px rgba(47,123,255,.4)}',
			'.netdiag-btn-start:not(:disabled):hover{box-shadow:0 6px 22px rgba(47,123,255,.55);transform:translateY(-1px)}',
			'.netdiag-btn-stop{background:' + this._theme.err + ';color:#fff}',
			'.netdiag-btn-ghost{background:transparent;border:1px solid ' + this._theme.border + ';color:' + this._theme.muted + '}',
			'.netdiag-bar{height:10px;border-radius:6px;background:' + this._theme.bgCard2 + ';overflow:hidden;margin-top:8px}',
			'.netdiag-bar>div{height:100%;border-radius:6px;background:linear-gradient(90deg,' + this._theme.accent + ',' + this._theme.accent2 + ');transition:width .4s}',
			'.netdiag-stat{display:flex;gap:16px;flex-wrap:wrap}',
			'.netdiag-stat .k{font-size:11px;color:' + this._theme.muted + '}',
			'.netdiag-stat .v{font-size:20px;font-weight:700;margin-top:2px}',
			'.netdiag-tag{display:inline-block;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600}',
			'.netdiag-tag-run{background:rgba(47,123,255,.18);color:' + this._theme.accent2 + '}',
			'.netdiag-tag-ok{background:rgba(46,230,166,.16);color:' + this._theme.ok + '}',
			'.netdiag-tag-warn{background:rgba(255,181,71,.16);color:' + this._theme.warn + '}',
			'.netdiag-tag-err{background:rgba(255,91,106,.16);color:' + this._theme.err + '}',
			'.netdiag-steps{margin:0;padding:0;list-style:none}',
			'.netdiag-steps li{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:8px;font-size:13px}',
			'.netdiag-steps li:nth-child(odd){background:' + this._theme.bgCard2 + '}',
			'.netdiag-steps .n{width:70px;font-weight:700;color:' + this._theme.text + '}',
			'.netdiag-steps .d{color:' + this._theme.muted + ';flex:1}',
			'.netdiag-dot{width:9px;height:9px;border-radius:50%;flex:none}',
			'.netdiag-result{border:1px solid ' + this._theme.accent + ';background:rgba(47,123,255,.08);border-radius:12px;padding:16px;font-size:14px;line-height:1.9}',
			'.netdiag-result .big{font-size:26px;font-weight:800;color:' + this._theme.accent2 + '}',
			'.netdiag-mono{font-family:"SF Mono",Consolas,monospace;font-size:12px}'
		].join('');
	},

	_section(title, body) {
		return E('div', { 'class': 'netdiag-card' }, [
			E('h3', {}, title),
			body
		]);
	},

	_field(id, label, value, ph, type) {
		return E('div', { 'class': 'netdiag-field' }, [
			E('label', {}, label),
			E('input', {
				'id': id, 'type': type || 'number',
				'value': value, 'placeholder': ph || ''
			})
		]);
	},

	// 读取配置输入
	_cfg() {
		var g = function (id, d) {
			var el = document.getElementById(id);
			var v = el ? parseInt(el.value, 10) : NaN;
			return isNaN(v) ? d : v;
		};
		var s = function (id, d) {
			var el = document.getElementById(id);
			return el && el.value ? el.value : d;
		};
		return {
			ip: s('nd-ip', '223.5.5.5'),
			port: g('nd-port', 53),
			start: g('nd-start', 2000),
			step_up: g('nd-up', 500),
			step_down: g('nd-down', 100),
			max: g('nd-max', 30000),
			settle: g('nd-settle', 3)
		};
	},

	_fmtConn(st) {
		st = st || {};
		var pct = st.percent != null ? st.percent : 0;
		return {
			total: st.total || 0,
			max: st.max || 0,
			pct: pct,
			tcp: st.tcp || 0,
			udp: st.udp || 0,
			est: st.established || 0,
			syn: st.syn || 0,
			tw: st.time_wait || 0
		};
	},

	// 解析 STEP/DONE 日志
	_parseLog(log) {
		var steps = [], result = null;
		if (!log) return { steps: steps, result: result };
		var lines = log.split('\n');
		for (var i = 0; i < lines.length; i++) {
			var l = lines[i].trim();
			if (l.indexOf('STEP ') === 0) {
				try { steps.push(JSON.parse(l.slice(5))); } catch (e) {}
			} else if (l.indexOf('DONE ') === 0) {
				try { result = JSON.parse(l.slice(5)); } catch (e) {}
			}
		}
		return { steps: steps, result: result };
	},

	_stepRow(s) {
		var dotCls = 'netdiag-dot';
		var dotColor = s.full ? this._theme.ok : this._theme.err;
		var tag = s.full ? E('span', { 'class': 'netdiag-tag netdiag-tag-ok' }, '✓ 全部建立')
			: E('span', { 'class': 'netdiag-tag netdiag-tag-err' }, '✗ 有失败');
		return E('li', {}, [
			E('span', { 'class': dotCls, 'style': 'background:' + dotColor }),
			E('span', { 'class': 'n' }, String(s.n)),
			E('span', { 'class': 'd' }, '建立 ' + s.ok + ' / 失败 ' + s.fail),
			tag,
			E('span', { 'class': 'netdiag-mono', 'style': 'color:' + this._theme.muted }, (s.elapsed || 0).toFixed(1) + 's')
		]);
	},

	render(data) {
		var self = this;
		var conn = this._fmtConn(data);

		var head = E('div', { 'class': 'netdiag-head' }, [
			E('div', { 'class': 'netdiag-logo' }, '压'),
			E('div', {}, [
				E('div', { 'class': 'netdiag-title' }, '网络压力诊断'),
				E('div', { 'class': 'netdiag-sub' }, '并发连接数压测 · 探测运营商 NAT/CGNAT 真实连接上限')
			])
		]);

		// 配置卡片
		var cfgCard = this._section('测试参数', E('div', {}, [
			E('div', { 'class': 'netdiag-grid' }, [
				this._field('nd-ip', '目标 IP', '223.5.5.5', '公网可达的测试目标', 'text'),
				this._field('nd-port', '目标端口', '53', '通常 53/80/443', 'number'),
				this._field('nd-start', '起始并发', '2000', '从多少连接开始测', 'number'),
				this._field('nd-up', '爬坡步长', '500', '成功时每次增加', 'number'),
				this._field('nd-down', '收敛步长', '100', '失败时每次减少', 'number'),
				this._field('nd-max', '最大上限', '30000', '测试停止上限', 'number'),
				this._field('nd-settle', '结算超时(秒)', '3', '判定连接成功的等待时长', 'number')
			]),
			E('div', { 'style': 'margin-top:16px;display:flex;gap:10px' }, [
				E('button', {
					'class': 'netdiag-btn netdiag-btn-start',
					'id': 'btn-start',
					'click': L.bind(this._start, this)
				}, '▶ 开始压测'),
				E('button', {
					'class': 'netdiag-btn netdiag-btn-stop',
					'id': 'btn-stop',
					'click': L.bind(this._stop, this)
				}, '■ 停止'),
				E('button', {
					'class': 'netdiag-btn netdiag-btn-ghost',
					'click': L.bind(this._refresh, this)
				}, '↻ 刷新')
			]),
			E('div', { 'id': 'nd-note', 'style': 'margin-top:12px;font-size:12px;color:' + this._theme.muted },
				'说明：从「起始并发」开始逐轮压测，全部建立成功则 +爬坡步长，出现失败则 -收敛步长向下逼近，最终定位运营商真实连接上限。建议目标填你能控制的高并发服务器以获得更准确结果。')
		]));

		// 连接数状态卡片
		var statCard = this._section('实时连接数', E('div', {}, [
			E('div', { 'class': 'netdiag-stat' }, [
				E('div', {}, [ E('div', { 'class': 'k' }, '当前连接数'), E('div', { 'class': 'v', 'id': 'nd-total', 'style': 'color:' + this._theme.accent2 }, String(conn.total)) ]),
				E('div', {}, [ E('div', { 'class': 'k' }, '内核上限'), E('div', { 'class': 'v' }, String(conn.max)) ]),
				E('div', {}, [ E('div', { 'class': 'k' }, '使用率'), E('div', { 'class': 'v', 'id': 'nd-pct' }, conn.pct + '%') ]),
				E('div', {}, [ E('div', { 'class': 'k' }, 'TCP / ESTABLISHED'), E('div', { 'class': 'v' }, conn.tcp + ' / ' + conn.est) ]),
				E('div', {}, [ E('div', { 'class': 'k' }, 'SYN / TIME_WAIT'), E('div', { 'class': 'v' }, conn.syn + ' / ' + conn.tw) ])
			]),
			E('div', { 'class': 'netdiag-bar' }, [
				E('div', { 'id': 'nd-bar', 'style': 'width:' + Math.min(100, conn.pct) + '%' })
			])
		]));

		// 进度/结果卡片
		var status = E('span', { 'id': 'nd-status', 'class': 'netdiag-tag netdiag-tag-run' }, '待命');
		var progressCard = this._section('压测进度', E('div', {}, [
			E('div', { 'style': 'margin-bottom:12px' }, status),
			E('ul', { 'class': 'netdiag-steps', 'id': 'nd-steps' }, [
				E('li', { 'style': 'color:' + this._theme.muted }, '尚未开始测试')
			]),
			E('div', { 'id': 'nd-result' })
		]));

		return E('div', { 'class': 'netdiag-wrap' }, [
			E('style', {}, this._css()),
			head, cfgCard, statCard, progressCard
		]);
	},

	_start() {
		var self = this;
		var cfg = this._cfg();
		if (!cfg.ip) {
			ui.addTimeLimitedNotification('网络压力诊断', '请填写目标 IP', 3000, 'error');
			return;
		}
		var b1 = document.getElementById('btn-start');
		var b2 = document.getElementById('btn-stop');
		if (b1) b1.setAttribute('disabled', 'true');
		if (b2) b2.setAttribute('disabled', 'true');

		this._setStatus('启动中…', 'run');
		this._setSteps([], true);

		fs.exec_direct(this._svc, ['conn_start', cfg.ip, String(cfg.port), String(cfg.start),
			String(cfg.step_up), String(cfg.step_down), String(cfg.max), String(cfg.settle)], 'json')
			.then(function (r) {
				if (r && r.started) {
					self._setStatus('压测运行中', 'run');
					self._poll();
				} else {
					self._setStatus('启动失败：' + ((r && r.error) || '未知错误'), 'err');
					if (b1) b1.removeAttribute('disabled');
					if (b2) b2.removeAttribute('disabled');
				}
			})
			.catch(function (err) {
				self._setStatus('启动失败：' + String(err), 'err');
				if (b1) b1.removeAttribute('disabled');
				if (b2) b2.removeAttribute('disabled');
			});
	},

	_poll() {
		var self = this;
		fs.exec_direct(this._svc, ['conn_status'], 'json').then(function (st) {
			st = st || {};
			self._updateStats(st);

			if (st.running) {
				self._renderLog(st.log || '');
				self._setStatus('压测运行中', 'run');
				// 继续轮询
				window.setTimeout(function () { self._poll(); }, 1500);
			} else if (st.done) {
				self._renderLog(st.log || '');
				self._renderResult(st.result || '');
				self._setStatus('压测完成', 'ok');
				self._resetBtns();
			} else {
				self._setStatus('待命', 'run');
				self._resetBtns();
			}
		}).catch(function (err) {
			self._setStatus('查询失败：' + String(err), 'err');
			self._resetBtns();
		});
	},

	_stop() {
		var self = this;
		fs.exec_direct(this._svc, ['conn_stop'], 'json').then(function () {
			self._setStatus('已停止', 'warn');
			self._resetBtns();
		});
	},

	_refresh() {
		var self = this;
		fs.exec_direct(this._svc, ['conn_stats'], 'json').then(function (st) {
			self._updateStats({ conntrack: (st && st.total) || 0, conntrack_max: (st && st.max) || 0 });
			var c = self._fmtConn(st);
			self._updateStats({ conntrack: c.total, conntrack_max: c.max });
		});
		fs.exec_direct(this._svc, ['conn_status'], 'json').then(function (st) {
			self._updateStats(st || {});
			if (st && st.log) self._renderLog(st.log);
			if (st && st.result) self._renderResult(st.result);
			if (st && st.done) self._setStatus('压测完成', 'ok');
			else if (st && st.running) self._setStatus('压测运行中', 'run');
			else self._setStatus('待命', 'run');
		});
	},

	_updateStats(st) {
		var total = st.conntrack, max = st.conntrack_max;
		if (total != null) {
			var el = document.getElementById('nd-total');
			if (el) el.textContent = String(total);
			var pct = (max > 0) ? Math.round(total * 100 / max) : 0;
			var p = document.getElementById('nd-pct');
			if (p) p.textContent = pct + '%';
			var bar = document.getElementById('nd-bar');
			if (bar) bar.style.width = Math.min(100, pct) + '%';
		}
	},

	_setStatus(txt, kind) {
		var el = document.getElementById('nd-status');
		if (!el) return;
		el.textContent = txt;
		var cls = 'netdiag-tag ';
		if (kind === 'ok') cls += 'netdiag-tag-ok';
		else if (kind === 'err') cls += 'netdiag-tag-err';
		else if (kind === 'warn') cls += 'netdiag-tag-warn';
		else cls += 'netdiag-tag-run';
		el.className = cls;
	},

	_setSteps(steps, loading) {
		var ul = document.getElementById('nd-steps');
		if (!ul) return;
		if (loading) {
			ul.innerHTML = '';
			ul.appendChild(E('li', { 'style': 'color:' + this._theme.muted }, '初始化测试…'));
			return;
		}
		ul.innerHTML = '';
		if (!steps.length) {
			ul.appendChild(E('li', { 'style': 'color:' + this._theme.muted }, '尚未开始测试'));
			return;
		}
		var self = this;
		steps.forEach(function (s) { ul.appendChild(self._stepRow(s)); });
	},

	_renderLog(log) {
		var p = this._parseLog(log);
		this._setSteps(p.steps, false);
	},

	_renderResult(resultStr) {
		var box = document.getElementById('nd-result');
		if (!box) return;
		if (!resultStr) { box.innerHTML = ''; return; }
		var r = null;
		try { r = JSON.parse(resultStr); } catch (e) {}
		if (!r) return;

		var final = r.final || 0;
		var upper = r.upper || final;
		var concl;
		if (final >= r.max) {
			concl = '连接数达到最大上限 ' + r.max + ' 仍未受限，运营商连接上限 ≥ ' + r.max;
		} else if (final > 0) {
			concl = '运营商真实连接数上限约为 ' + final + ' ~ ' + upper + ' 条并发连接';
		} else {
			concl = '未探测到成功连接，请检查目标 IP/端口是否可达';
		}

		box.innerHTML = '';
		box.appendChild(E('div', { 'class': 'netdiag-result' }, [
			E('div', { 'style': 'color:' + this._theme.muted, 'font-size': 12 }, '目标 ' + r.target + ' · 耗时 ' + (r.elapsed || 0).toFixed(1) + 's · ' + ((r.steps && r.steps.length) || 0) + ' 轮'),
			E('div', { 'style': 'margin-top:8px' }, [
				E('span', { 'class': 'big' }, String(final)),
				E('span', { 'style': 'color:' + this._theme.muted }, ' 条并发连接')
			]),
			E('div', { 'style': 'margin-top:6px' }, concl)
		]));
	},

	_resetBtns() {
		var b1 = document.getElementById('btn-start');
		var b2 = document.getElementById('btn-stop');
		if (b1) b1.removeAttribute('disabled');
		if (b2) b2.removeAttribute('disabled');
	}
});
