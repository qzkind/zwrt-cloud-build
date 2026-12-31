'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

var G = '#4CAF50', O = '#F57C00', R = '#F44336', GR = '#9e9e9e';

return view.extend({
	_svc: '/etc/init.d/voice',
	_st: null,

	load() {
		return Promise.all([
			uci.load('voice'),
			uci.load('ports').catch(function () {}),
			L.resolveDefault(fs.exec_direct(this._svc, ['srv_status'], 'json'), {})
		]);
	},

	_notify(msg, isError) {
		ui.addTimeLimitedNotification(null, E('p', msg), 3000, isError ? 'error' : 'info');
	},

	handleSaveApply(ev, mode) {
		var self = this;
		return this.handleSave(ev).then(function () {
			return ui.changes.apply(mode == '0');
		}).then(function () {
			return fs.exec_direct(self._svc, ['restart'], 'json');
		}).then(function (res) {
			var r = res || {};
			self._notify(r.error || r.message || '配置已保存并应用', r.ok === false);
			return self._refreshStatus();
		}).catch(function (err) {
			self._notify(String(err), true);
		});
	},

	_applyAction(action, ev) {
		var btn = ev.currentTarget;
		var self = this;
		btn.setAttribute('disabled', 'true');
		return fs.exec_direct(this._svc, [action], 'json')
			.then(function (res) {
				var r = res || {};
				self._notify(r.error || r.message || '操作成功', r.ok === false);
				return self._refreshStatus();
			})
			.catch(function (err) {
				self._notify(String(err), true);
			})
			.finally(function () {
				btn.removeAttribute('disabled');
			});
	},

	_toggleTrunk(ev) {
		var btn = ev.currentTarget;
		var self = this;
		var cur = (this._st && this._st.trunk_enabled) ? '1' : '0';
		var nv = (cur == '1') ? '0' : '1';
		btn.setAttribute('disabled', 'true');
		uci.set('voice', 'ims', 'enabled', nv);
		return ui.changes.apply(true)
			.then(function () {
				return fs.exec_direct(self._svc, ['restart'], 'json');
			})
			.then(function () {
				return self._refreshStatus();
			})
			.catch(function (err) {
				self._notify(String(err), true);
			})
			.finally(function () {
				btn.removeAttribute('disabled');
			});
	},

	_bg(color) {
		return {
			'#4CAF50': 'rgba(76,175,80,.14)',
			'#F57C00': 'rgba(245,124,0,.14)',
			'#F44336': 'rgba(244,67,54,.14)',
			'#9e9e9e': 'rgba(0,0,0,.08)'
		}[color] || 'rgba(0,0,0,.08)';
	},

	// HTML 转义（防止状态值注入）
	_esc(s) {
		return String(s == null ? '' : s)
			.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
	},

	// 圆点状态指示
	_dot(color, size) {
		size = size || 10;
		return '<span style="display:inline-block;width:' + size + 'px;height:' + size
			+ 'px;border-radius:50%;background:' + color
			+ ';box-shadow:0 0 0 3px ' + this._bg(color) + '"></span>';
	},

	_trunkColor(state) {
		if (state == 'registered') return G;
		if (state == 'unregistered') return R;
		return GR;
	},

	_trunkText(state) {
		if (state == 'disabled') return '未启用';
		if (state == 'registered') return '已注册';
		if (state == 'unregistered') return '未注册';
		return '服务未运行';
	},

	// 注册横幅：醒目标示「中继启用状态 + 每条外线 LIN 注册结果」
	_regBanner(st) {
		var trunkOn = !!st.trunk_enabled;
		var state = st.trunk_state || 'stopped';
		var title, sub, c;
		if (!trunkOn) {
			title = '中继未启用'; sub = '开启 IMS 中继后，外线才会向运营商注册'; c = GR;
		} else if (state == 'registered') {
			title = '中继已启用 · 注册成功'; sub = '已成功注册到运营商 IMS 网络'; c = G;
		} else if (state == 'unregistered') {
			title = '中继已启用 · 注册失败'; sub = '请检查鉴权账号密码与网络连通'; c = R;
		} else {
			title = '中继已启用'; sub = '语音服务未运行，暂未注册'; c = O;
		}
		var html = '<div style="border-left:4px solid ' + c + ';background:' + this._bg(c)
			+ ';border-radius:8px;padding:14px 16px;margin-bottom:12px">'
			+ '<div style="display:flex;align-items:center;gap:12px">'
			+ this._dot(c, 14)
			+ '<div>'
			+ '<div style="font-size:17px;font-weight:700;color:' + c + '">' + title + '</div>'
			+ '<div style="font-size:12px;color:#888;margin-top:2px">' + sub + '</div>'
			+ '</div></div>';

		var ts = st.trunks || [];
		var en = [];
		for (var i = 0; i < ts.length; i++) if (ts[i].enabled) en.push(ts[i]);
		if (en.length) {
			html += '<div style="margin-top:12px;padding-top:10px;border-top:1px dashed rgba(0,0,0,.12)">';
			for (var j = 0; j < en.length; j++) {
				var t = en[j];
				var ok = t.registered;
				html += '<div style="display:flex;align-items:center;gap:10px;padding:6px 0;font-size:13px">'
					+ this._dot(ok ? G : R, 12)
					+ '<span style="background:#2563eb;color:#fff;border-radius:4px;padding:1px 9px;'
					+ 'font-size:12px;font-weight:700;line-height:18px">LIN' + this._esc(t.port) + '</span>'
					+ '<span style="color:#222;font-weight:600">' + this._esc(t.phone) + '</span>'
					+ '<span style="margin-left:auto;color:' + (ok ? G : R) + ';font-weight:700">'
					+ (ok ? '已注册' : '未注册') + '</span></div>';
			}
			html += '</div>';
		}
		html += '</div>';
		return html;
	},

	// 状态行：圆点 + 标签 + 值
	_statRow(color, label, valHtml) {
		return '<div style="display:flex;align-items:center;gap:12px;padding:11px 16px;'
			+ 'border-bottom:1px solid rgba(128,128,128,.12)">'
			+ this._dot(color)
			+ '<span style="font-weight:600;color:#666;width:86px;flex:none;font-size:13px">' + label + '</span>'
			+ '<span style="flex:1;color:#222;font-size:13px;display:flex;align-items:center;flex-wrap:wrap;gap:8px">'
			+ valHtml + '</span></div>';
	},

	// 内部分机在线/离线卡片：每个内线分机用颜色圆点标出注册状态
	_extCard(es) {
		var rows = '';
		for (var i = 0; i < es.length; i++) {
			var e = es[i];
			var c, txt;
			if (!e.enabled) { c = GR; txt = '未启用'; }
			else if (e.inuse) { c = O; txt = '通话中'; }
			else if (e.online) { c = G; txt = '在线'; }
			else { c = R; txt = '离线'; }
			rows += '<div style="display:flex;align-items:center;gap:10px;padding:7px 0;font-size:13px">'
				+ this._dot(c, 12)
				+ '<span style="background:#2563eb;color:#fff;border-radius:4px;padding:1px 9px;'
				+ 'font-size:12px;font-weight:700;line-height:18px">' + this._esc(e.ext) + '</span>'
				+ '<span style="color:#222;font-weight:600">' + this._esc(e.name || '') + '</span>'
				+ '<span style="margin-left:auto;color:' + c + ';font-weight:700">' + txt + '</span></div>';
		}
		if (!es.length) return '';
		return '<div style="margin-top:12px;background:#fff;border:1px solid rgba(128,128,128,.18);'
			+ 'border-radius:10px;padding:12px 16px">'
			+ '<div style="font-size:13px;font-weight:700;color:#444;margin-bottom:2px">内部分机在线状态</div>'
			+ rows + '</div>';
	},

	// 生成完整状态区 HTML
	_renderStatus(st) {
		st = st || {};
		var run = !!st.running;
		var w = st.wan || {};
		var iface = w.iface || 'pon.132';
		var exists = !!w.exists, up = !!w.up;
		var addr = w.address || '';
		var proxy = w.proxy || '';
		var sbc = !!w.sbc_reachable;
		var state = st.trunk_state || 'stopped';
		var trunkOn = !!st.trunk_enabled;

		var runHtml = '<b style="color:' + (run ? G : R) + '">' + (run ? '运行中' : '已停止') + '</b>'
			+ (run && st.pid ? ' <span style="color:#aaa">pid ' + this._esc(st.pid) + '</span>' : '');

		var trunkHtml = '<b style="color:' + this._trunkColor(state) + '">' + this._trunkText(state) + '</b>';
		if (trunkOn)
			trunkHtml += ' <button class="cbi-button cbi-button-reset" data-action="trunk-toggle">禁用中继</button>';
		else
			trunkHtml += ' <button class="cbi-button cbi-button-action important" data-action="trunk-toggle">启用中继</button>';

		var ts = st.trunks || [];
		var en = 0, reg = 0;
		for (var i = 0; i < ts.length; i++)
			if (ts[i].enabled) { en++; if (ts[i].registered) reg++; }
		var trunkSumHtml;
		if (en === 0) trunkSumHtml = '<span style="color:#aaa">未启用外线</span>';
		else trunkSumHtml = '<b style="color:' + (reg === en ? G : R) + '">' + reg + ' / ' + en + ' 已注册</b>';

		var ifaceHtml;
		if (!exists) ifaceHtml = '<span style="color:' + GR + '">未创建</span> <code>' + this._esc(iface) + '</code>';
		else if (!up) ifaceHtml = '<span style="color:' + O + '">无地址</span> <code>' + this._esc(iface) + '</code>';
		else ifaceHtml = '<b style="color:' + G + '">已连接</b> <code>' + this._esc(iface) + '</code>';

		var addrHtml = addr
			? '<b>' + this._esc(addr) + '</b>'
			: '<span style="color:' + GR + '">未获取</span>';

		var sbcHtml = '<b style="color:' + (sbc ? G : R) + '">' + (sbc ? '可达' : '不可达') + '</b>'
			+ (proxy ? ' <span style="color:#aaa">' + this._esc(proxy) + '</span>' : '');

		var fxsHtml = st.fxs_driver
			? '<b style="color:' + G + '">驱动已加载</b> <span style="color:#888">原生电话口可用</span>'
			: '<b style="color:' + GR + '">驱动未加载</b> <span style="color:#888">原生电话口预留</span>';

		var html = this._regBanner(st);
		html += '<div style="background:#fff;border:1px solid rgba(128,128,128,.18);border-radius:10px;overflow:hidden">';
		html += this._statRow(run ? G : R, '服务运行', runHtml);
		html += this._statRow(this._trunkColor(state), 'IMS 中继', trunkHtml);
		html += this._statRow(en ? (reg === en ? G : R) : GR, '外线注册', trunkSumHtml);
		html += this._statRow((exists && up) ? G : (exists ? O : GR), '语音接口', ifaceHtml);
		html += this._statRow(addr ? G : GR, '接口地址', addrHtml);
		html += this._statRow(sbc ? G : R, 'SBC 连通', sbcHtml);
		html += this._statRow(st.fxs_driver ? G : GR, 'FXS 原生口', fxsHtml);
		html += '</div>';

		html += this._extCard(st.extensions || []);

		html += '<div style="margin-top:12px;display:flex;gap:8px">';
		if (run)
			html += '<button class="cbi-button cbi-button-action important" data-action="restart">重启服务</button>'
				+ '<button class="cbi-button cbi-button-reset" data-action="stop">停止服务</button>';
		else
			html += '<button class="cbi-button cbi-button-action important" data-action="start">启动服务</button>';
		html += '</div>';
		return html;
	},

	// 状态区事件委托
	_onStatusClick(ev) {
		var btn = ev.target.closest('button[data-action]');
		if (!btn) return;
		ev.preventDefault();
		var act = btn.getAttribute('data-action');
		if (act == 'trunk-toggle') this._toggleTrunk({ currentTarget: btn });
		else this._applyAction(act, { currentTarget: btn });
	},

	_refreshStatus() {
		var self = this;
		if (this._refreshing) return Promise.resolve();
		this._refreshing = true;
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			self._st = st;
			var box = document.getElementById('voice-status');
			if (box) box.innerHTML = self._renderStatus(st);
		}).finally(function () {
			self._refreshing = false;
		});
	},

	// 给表单里的密码输入框逐个添加「显示/隐藏」按钮
	_addPassToggles(mapEl) {
		var inputs = mapEl.querySelectorAll('input[type="password"]');
		for (var i = 0; i < inputs.length; i++) {
			(function (input) {
				var btn = E('button', {
					'class': 'cbi-button cbi-button-neutral',
					'type': 'button',
					'click': function (ev) {
						ev.preventDefault();
						var showing = (input.type === 'text');
						input.type = showing ? 'password' : 'text';
						btn.textContent = showing ? '显示' : '隐藏';
					}
				}, '显示');
				input.parentNode.insertBefore(btn, input.nextSibling);
			})(inputs[i]);
		}
	},

	// 外线表格长字段（固话号码 / 鉴权用户名）：列表态默认省略显示，悬停可见完整值，进入编辑(弹窗)显示完整
	_fixAuthColumn(mapEl) {
		var targets = ['固话号码', '鉴权用户名'];
		var tables = mapEl.querySelectorAll('table.cbi-section-table');
		for (var t = 0; t < tables.length; t++) {
			var head = tables[t].querySelector('tr.cbi-section-table-head')
				|| tables[t].querySelector('tr:first-child');
			if (!head) continue;
			var ths = head.querySelectorAll('th');
			var idxs = [];
			for (var i = 0; i < ths.length; i++) {
				if (targets.indexOf(ths[i].textContent.trim()) >= 0) idxs.push(i);
			}
			if (!idxs.length) continue;
			var rows = tables[t].querySelectorAll('tr.cbi-section-table-row');
			for (var r = 0; r < rows.length; r++) {
				var tds = rows[r].querySelectorAll(':scope > td');
				for (var k = 0; k < idxs.length; k++) {
					var idx = idxs[k];
					if (tds.length <= idx) continue;
					var td = tds[idx];
					var val = td.textContent.trim();
					if (val) td.title = val;
					td.style.maxWidth = '150px';
					td.style.overflow = 'hidden';
					td.style.textOverflow = 'ellipsis';
					td.style.whiteSpace = 'nowrap';
				}
			}
		}
	},

	// 运营商预设联动：选择运营商后自动填充 IMS 的 VLAN/归属域/SBC/端口（预设为空则清空，留手动填写）
	_bindOpSelect(opData) {
		var sel = document.getElementById('cbid.voice.ims.op');
		if (!sel) return;
		var setVal = function (fid, val) {
			var el = document.getElementById('cbid.voice.ims.' + fid);
			if (el) el.value = (val == null || val === '') ? '' : val;
		};
		sel.addEventListener('change', function () {
			var d = opData[sel.value];
			if (d) {
				setVal('vlan', d.voice_vlan);
				setVal('realm', d.realm);
				setVal('proxy', d.proxy);
				setVal('port', d.port);
			} else {
				setVal('vlan', '');
				setVal('realm', '');
				setVal('proxy', '');
				setVal('port', '');
			}
		});
	},

	render(data) {
		var st = data[1] || {};
		this._st = st;
		var m = new form.Map('voice', '语音服务器');

		// 运营商预设数据（来自 /etc/config/ports 的 operator 段）
		var opData = {};
		try {
			var opSecs = uci.sections('ports', 'operator') || [];
			for (var i = 0; i < opSecs.length; i++) {
				if (opSecs[i]['name']) opData[opSecs[i]['name']] = opSecs[i];
			}
		} catch (e) {}

		// 全局
		var s = m.section(form.NamedSection, 'voice', 'voice', '全局配置');
		var o;
		o = s.option(form.Flag, 'enabled', '启用语音服务');
		o = s.option(form.ListValue, 'transport', '传输协议');
		o.value('udp', 'UDP');
		o.value('tcp', 'TCP');
		o.value('both', 'UDP + TCP');
		o.default = 'udp';
		o = s.option(form.Value, 'bind', '监听地址');
		o.datatype = 'string';
		o.default = '0.0.0.0';

		// 外网注册(NAT 穿透)：让内线分机可以从公网注册进来
		o = s.option(form.Flag, 'remote_enabled', '外网注册');
		o.description = '开启后允许公网分机注册到本机（自动放行 UDP 5060 + 10000-20000 入站，并按内/外网自动切换信令与媒体地址）';
		o = s.option(form.Value, 'external_addr', '公网地址');
		o.datatype = 'string';
		o.placeholder = '留空自动取 WAN 地址，或填 DDNS 域名 / 公网 IP';
		o.description = '公网分机拨入用的地址。运营商给了私网 WAN IP 时，需填 DDNS 域名并在上游路由器做端口映射';
		o = s.option(form.Value, 'local_net', '内网网段');
		o.datatype = 'string';
		o.placeholder = '192.168.0.0/16,10.0.0.0/8,172.16.0.0/12';
		o.description = '逗号分隔的内网网段（CIDR）。源地址在此网段内的分机按内网处理，其余按外网处理';

		// IMS 全局
		var im = m.section(form.NamedSection, 'ims', 'ims', '运营商 IMS 设置');
		var io;
		io = im.option(form.Flag, 'enabled', '启用 IMS 中继');

		// 运营商预设下拉：选择后自动填充下方 VLAN / 归属域 / SBC（预设为空的字段留空，可手动填写）
		io = im.option(form.ListValue, 'op', '运营商预设');
		io.value('', '（手动配置）');
		for (var k in opData)
			io.value(opData[k]['name'], opData[k]['label'] || opData[k]['name']);
		io.description = '选择运营商后自动填充下方参数（预设为空请手动填写），保存应用后自动创建语音 VLAN 接口与 SBC 路由';

		io = im.option(form.Value, 'vlan', '语音 VLAN');
		io.datatype = 'uinteger';
		io.placeholder = '43';
		io = im.option(form.Value, 'realm', '归属域名');
		io.datatype = 'string';
		io.placeholder = 'fj.ctcims.cn';
		io = im.option(form.Value, 'proxy', 'SBC / Outbound 服务器');
		io.datatype = 'string';
		io.placeholder = '172.31.42.1';
		io = im.option(form.Value, 'port', '服务器端口');
		io.datatype = 'uinteger';
		io.placeholder = '5060';
		io = im.option(form.TextValue, 'digit_map', '数图');
		io.rows = 5;
		io.description = '呼出拨号规则（digit map），多个模式用 | 分隔，x=0-9，T=超时。匹配方式：最大匹配（最长匹配优先）';

		// 外线（默认 1 路，可手动增删）
		var trk = m.section(form.GridSection, 'trunk', '外线');
		trk.anonymous = true;
		trk.addremove = true;
		trk.modal = true;

		o = trk.option(form.Flag, 'enabled', '启用');

		o = trk.option(form.Value, 'port', '电话口');
		o.datatype = 'uinteger';
		o.placeholder = '1';

		o = trk.option(form.Value, 'phone', '固话号码');
		o.datatype = 'string';
		o.placeholder = '+8659138288663';

		o = trk.option(form.Value, 'auth_user', '鉴权用户名');
		o.datatype = 'string';
		o.placeholder = '+8659138288663@fj.ims.chinaunicom.cn';

		o = trk.option(form.Value, 'password', '鉴权密码');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('voice', section_id, 'password', value);
		};

		o = trk.option(form.ListValue, 'ring_ext', '呼入分机');
		o.value('', '（默认：第一个启用内线）');
		var extSecs = uci.sections('voice', 'extension') || [];
		for (var e = 0; e < extSecs.length; e++) {
			var eno = extSecs[e]['extension'];
			if (eno)
				o.value(eno, eno + (extSecs[e]['name'] ? '（' + extSecs[e]['name'] + '）' : ''));
		}

		// 内线（可增删，数量不限）
		var ext = m.section(form.GridSection, 'extension', '内部分机');
		ext.anonymous = true;
		ext.addremove = true;

		o = ext.option(form.Flag, 'enabled', '启用');

		o = ext.option(form.Value, 'extension', '分机号');
		o.datatype = 'uinteger';
		o.placeholder = '601';

		o = ext.option(form.Value, 'name', '名称');
		o.datatype = 'string';
		o.placeholder = '话机1';

		o = ext.option(form.Value, 'secret', '分机密码');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('voice', section_id, 'secret', value);
		};

		return m.render().then(L.bind(function (mapEl) {
			this._addPassToggles(mapEl);
			this._fixAuthColumn(mapEl);
			this._bindOpSelect(opData);
			var statusBox = E('div', {
				'id': 'voice-status',
				'click': L.bind(this._onStatusClick, this)
			});
			statusBox.innerHTML = this._renderStatus(st);
			// 定时刷新状态，内线在线/离线实时可见
			var self = this;
			if (this._timer) clearInterval(this._timer);
			this._timer = setInterval(function () {
				self._refreshStatus();
			}, 5000);
			return E('div', { 'style': 'max-width:900px;margin:0 auto' }, [
				statusBox,
				mapEl
			]);
		}, this));
	}
});
