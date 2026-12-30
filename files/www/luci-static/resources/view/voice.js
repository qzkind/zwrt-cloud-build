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

	// 注册横幅：醒目标示「注册成功 / 失败」
	_regBanner(st) {
		var state = st.trunk_state || 'stopped';
		var conf = {
			'disabled':     { t: '中继未启用', s: '未开启 IMS 中继，仅内部分机可互打', c: GR },
			'stopped':      { t: '服务未运行', s: '语音服务未启动，暂无法注册', c: GR },
			'registered':   { t: '注册成功', s: '已成功注册到运营商 IMS 网络', c: G },
			'unregistered': { t: '注册失败', s: '未能注册到运营商，请检查账号密码与网络连通', c: R }
		};
		var c = conf[state] || { t: state, s: '', c: GR };
		var html = '<div style="border-left:4px solid ' + c.c + ';background:' + this._bg(c.c)
			+ ';border-radius:8px;padding:14px 16px;margin-bottom:12px">'
			+ '<div style="display:flex;align-items:center;gap:12px">'
			+ this._dot(c.c, 14)
			+ '<div>'
			+ '<div style="font-size:17px;font-weight:700;color:' + c.c + '">' + c.t + '</div>'
			+ '<div style="font-size:12px;color:#888;margin-top:2px">' + c.s + '</div>'
			+ '</div></div>';

		var ts = st.trunks || [];
		var en = [];
		for (var i = 0; i < ts.length; i++) if (ts[i].enabled) en.push(ts[i]);
		if (en.length) {
			html += '<div style="margin-top:12px;padding-top:10px;border-top:1px dashed rgba(0,0,0,.12)">';
			for (var j = 0; j < en.length; j++) {
				var t = en[j];
				var ok = t.registered;
				html += '<div style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:13px">'
					+ this._dot(ok ? G : R)
					+ '<span style="color:#888">端口' + this._esc(t.port) + '</span>'
					+ '<span style="color:#222;font-weight:600">' + this._esc(t.phone) + '</span>'
					+ '<span style="margin-left:auto;color:' + (ok ? G : R) + ';font-weight:600">'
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

		html += '<div style="margin-top:12px;display:flex;gap:8px">'
			+ '<button class="cbi-button cbi-button-action important" data-action="restart">重启服务</button>'
			+ '<button class="cbi-button cbi-button-action" data-action="start">启动</button>'
			+ '<button class="cbi-button cbi-button-reset" data-action="stop">停止</button>'
			+ '</div>';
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
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			self._st = st;
			var box = document.getElementById('voice-status');
			if (box) box.innerHTML = self._renderStatus(st);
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

	// 外线「鉴权用户名」列过长：列表态默认省略，悬停可见完整值，进入编辑(弹窗)显示完整
	_fixAuthColumn(mapEl) {
		var tables = mapEl.querySelectorAll('table.cbi-section-table');
		for (var t = 0; t < tables.length; t++) {
			var head = tables[t].querySelector('tr.cbi-section-table-head')
				|| tables[t].querySelector('tr:first-child');
			if (!head) continue;
			var ths = head.querySelectorAll('th');
			var idx = -1;
			for (var i = 0; i < ths.length; i++) {
				if (ths[i].textContent.trim() === '鉴权用户名') { idx = i; break; }
			}
			if (idx < 0) continue;
			var rows = tables[t].querySelectorAll('tr.cbi-section-table-row');
			for (var r = 0; r < rows.length; r++) {
				var tds = rows[r].querySelectorAll(':scope > td');
				if (tds.length <= idx) continue;
				var td = tds[idx];
				var val = td.textContent.trim();
				if (val) td.title = val;
				td.style.maxWidth = '200px';
				td.style.overflow = 'hidden';
				td.style.textOverflow = 'ellipsis';
				td.style.whiteSpace = 'nowrap';
			}
		}
	},

	render(data) {
		var st = data[1] || {};
		this._st = st;
		var m = new form.Map('voice', '语音服务器',
			'基于 Asterisk 的 SIP 语音网关。外线默认 1 路（运营商线路），可按需手动增加；内部分机数量不限、可增删改。外线与内线配置分离，FXS 原生口需中兴 SLIC/DAHDI 驱动（预留）。');

		// 全局
		var s = m.section(form.NamedSection, 'voice', 'voice', '全局配置');
		var o;
		o = s.option(form.Flag, 'enabled', '启用语音服务', '开机自启并在保存后自动应用。');
		o.default = o.enabled;
		o = s.option(form.ListValue, 'transport', '传输协议');
		o.value('udp', 'UDP');
		o.value('tcp', 'TCP');
		o.value('both', 'UDP + TCP');
		o.default = 'udp';
		o = s.option(form.Value, 'bind', '监听地址', '0.0.0.0 监听所有接口。');
		o.datatype = 'string';
		o.default = '0.0.0.0';

		// IMS 全局
		var im = m.section(form.NamedSection, 'ims', 'ims', '运营商 IMS 设置',
			'语音连接可配置：填写语音 VLAN 后保存，会自动生成 pon.<VLAN> 子接口 + voip DHCP 接口 + 到 SBC 网段的路由。归属域名与 SBC 服务器为所有外线共享。');
		var io;
		io = im.option(form.Flag, 'enabled', '启用 IMS 中继', '关闭后仅保留内部分机互打，不向运营商注册出局。');
		io.default = io.enabled;
		io = im.option(form.Value, 'vlan', '语音 VLAN', '输入 VLAN 号，保存后自动生成语音连接。');
		io.datatype = 'uinteger';
		io.placeholder = '132';
		io = im.option(form.Value, 'realm', '归属域名');
		io.datatype = 'string';
		io.placeholder = 'fj.ims.chinaunicom.cn';
		io = im.option(form.Value, 'proxy', 'SBC / Outbound 服务器', '建议填 IP 地址更稳定。');
		io.datatype = 'string';
		io.placeholder = '172.16.0.17';
		io = im.option(form.Value, 'port', '服务器端口');
		io.datatype = 'uinteger';
		io.placeholder = '5060';

		// 外线（默认 1 路，可手动增删）
		var trk = m.section(form.GridSection, 'trunk', '外线（默认 1 路，可按需增删）',
			'每条外线对应一路运营商线路：固话号 + IMS 鉴权账号密码。呼入默认转到「呼入分机」，留空则转第一个启用内线。点下方「添加」新增外线，行尾可删除。');
		trk.anonymous = true;
		trk.addremove = true;
		trk.modal = true;

		o = trk.option(form.Flag, 'enabled', '启用');
		o.default = o.enabled;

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

		o = trk.option(form.Value, 'ring_ext', '呼入分机', '该外线呼入时转接的内线分机号，留空转第一个启用内线。');
		o.datatype = 'uinteger';
		o.placeholder = '601';

		// 内线（可增删，数量不限）
		var ext = m.section(form.GridSection, 'extension', '内部分机（可增删，数量不限）',
			'每个内线对应一部下挂话机/软电话/ATA。填写分机号 + 名称 + 分机密码（话机注册用）。点「添加」新增分机，行尾可删除。');
		ext.anonymous = true;
		ext.addremove = true;

		o = ext.option(form.Flag, 'enabled', '启用');
		o.default = o.enabled;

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
			var statusBox = E('div', {
				'id': 'voice-status',
				'click': L.bind(this._onStatusClick, this)
			});
			statusBox.innerHTML = this._renderStatus(st);
			return E('div', { 'style': 'max-width:900px;margin:0 auto' }, [
				statusBox,
				mapEl
			]);
		}, this));
	}
});
