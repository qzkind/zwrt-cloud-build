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

	_onTrunkClick(ev) {
		var btn = ev.target.closest('[data-trunk-btn] button');
		if (!btn) return;
		ev.preventDefault();
		this._toggleTrunk({ currentTarget: btn });
	},

	// 状态徽章(统一圆角样式)
	_badge(label, color) {
		return '<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 12px;'
			+ 'border-radius:12px;font-size:12px;font-weight:600;color:' + color
			+ ';background:' + this._bg(color) + '">'
			+ '<span style="width:7px;height:7px;border-radius:50%;background:' + color + '"></span>'
			+ label + '</span>';
	},
	_bg(color) {
		return {
			'#4CAF50': 'rgba(76,175,80,.14)',
			'#F57C00': 'rgba(245,124,0,.14)',
			'#F44336': 'rgba(244,67,54,.14)',
			'#9e9e9e': 'rgba(0,0,0,.08)'
		}[color] || 'rgba(0,0,0,.08)';
	},

	_refreshStatus() {
		var self = this;
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			self._st = st;
			var run = document.getElementById('voice-running');
			var pid = document.getElementById('voice-pid');
			var trunk = document.getElementById('voice-trunk');
			var fxs = document.getElementById('voice-fxs');
			var lines = document.getElementById('voice-lines');
			if (run) {
				run.textContent = st.running ? '运行中' : '已停止';
				run.style.color = st.running ? G : R;
			}
			if (pid) pid.textContent = st.pid || '-';
			if (trunk) trunk.innerHTML = self._trunkBadge(st);
			if (fxs) fxs.innerHTML = self._fxsBadge(st);
			if (lines) lines.innerHTML = self._lineTable(st.lines || []);
			self._refreshWan(st);
		});
	},

	_refreshWan(st) {
		var w = this._wanLines(st);
		var a = document.getElementById('voice-wan-iface');
		var b = document.getElementById('voice-wan-addr');
		var c = document.getElementById('voice-wan-sbc');
		if (a) a.innerHTML = w.iface;
		if (b) b.innerHTML = w.addr;
		if (c) c.innerHTML = w.sbc;
	},

	_wanLines(st) {
		var w = st.wan || {};
		var iface = w.iface || 'pon.132';
		var exists = !!w.exists, up = !!w.up;
		var addr = w.address || '';
		var proxy = w.proxy || '';
		var sbc = !!w.sbc_reachable;

		var ifHtml;
		if (!exists) ifHtml = this._badge('未创建', GR) + ' <code>' + iface + '</code>';
		else if (!up) ifHtml = this._badge('无地址', O) + ' <code>' + iface + '</code>';
		else ifHtml = this._badge('已连接', G) + ' <code>' + iface + '</code>';

		var addrHtml = addr
			? '<b>' + addr + '</b>'
			: '<span style="color:' + GR + '">未获取</span>';

		var sbcHtml;
		if (sbc) sbcHtml = this._badge('可达', G) + ' ' + proxy;
		else sbcHtml = this._badge('不可达', R) + ' ' + proxy;

		return { iface: ifHtml, addr: addrHtml, sbc: sbcHtml };
	},

	_trunkBadge(st) {
		var state = st.trunk_state || 'stopped';
		var label, color, btn;
		if (state == 'disabled') {
			label = '已禁用'; color = GR;
			btn = '<button class="cbi-button cbi-button-action important" data-act="trunk-on">启用中继</button>';
		} else if (state == 'registered') {
			label = '已注册'; color = G;
			btn = '<button class="cbi-button cbi-button-reset" data-act="trunk-off">禁用中继</button>';
		} else if (state == 'unregistered') {
			label = '未注册'; color = O;
			btn = '<button class="cbi-button cbi-button-reset" data-act="trunk-off">禁用中继</button>';
		} else {
			label = '服务未运行'; color = GR; btn = '';
		}
		var html = this._badge(label, color);
		if (btn) html += ' <span data-trunk-btn style="margin-left:8px">' + btn + '</span>';
		return html;
	},

	_fxsBadge(st) {
		if (st.fxs_driver)
			return this._badge('驱动已加载', G) + ' 原生电话口可用';
		return this._badge('驱动未加载', GR) + ' 原生电话口预留';
	},

	_lineTable(ls) {
		var html = '<div class="cbi-section"><h3>线路注册状态</h3>';
		html += '<div style="display:flex;flex-direction:column;gap:8px">';
		if (!ls.length) {
			html += '<div style="color:' + GR + ';padding:8px 4px">服务未运行，暂无线路状态</div>';
		}
		for (var i = 0; i < ls.length; i++) {
			var e = ls[i];
			var typ = (e.mode == 'fxs') ? 'FXS' : 'SIP';
			var info = '分机 <b>' + e.ext + '</b>';
			if (e.phone) info += ' · ' + e.phone;
			html += '<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;'
				+ 'border:1px solid rgba(128,128,128,.25);border-radius:10px">'
				+ '<div style="font-weight:600;min-width:52px;font-size:13px">线路 ' + e.port + '</div>'
				+ '<span style="min-width:40px;font-size:12px;color:' + GR + '">' + typ + '</span>'
				+ '<span style="min-width:40px;font-size:12px;color:' + GR + '">口 ' + e.port + '</span>'
				+ '<div style="flex:1;font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + info + '</div>'
				+ this._regBadge(e)
				+ '</div>';
		}
		html += '</div></div>';
		return html;
	},

	_regBadge(e) {
		if (!e.enabled) return this._badge('未启用', GR);
		if (e.mode == 'fxs') {
			return (e.fxs_state == 'active')
				? this._badge('已激活', G)
				: this._badge('无驱动', GR);
		}
		return e.registered ? this._badge('已注册', G) : this._badge('未注册', O);
	},

	_statusCard(st) {
		st = st || {};
		var self = this;
		var w = self._wanLines(st);
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '服务状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '运行状态'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', {
						'id': 'voice-running',
						'style': 'font-weight:bold;color:' + (st.running ? G : R)
					}, st.running ? '运行中' : '已停止')
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '进程 PID'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'voice-pid' }, st.pid || '-') ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, 'IMS 中继'),
				E('div', { 'class': 'cbi-value-field', 'click': L.bind(this._onTrunkClick, this) }, [
					E('span', { 'id': 'voice-trunk' }, self._trunkBadge(st))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, 'FXS 原生口'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'voice-fxs' }, self._fxsBadge(st))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '服务控制'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'restart') }, '重启'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'start') }, '启动'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'stop') }, '停止')
				])
			]),
			E('h3', {}, '网络状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '语音接口'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'voice-wan-iface' }, w.iface) ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '接口地址'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'voice-wan-addr' }, w.addr) ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, 'SBC 连通'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'voice-wan-sbc' }, w.sbc) ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '线路状态'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('div', { 'id': 'voice-lines' }, self._lineTable(st.lines || []))
				])
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		this._st = st;
		var m = new form.Map('voice', '语音服务器', '基于 Asterisk 的 4 线路 SIP 语音网关（对标迅时 MX50）。4 个电话口各对应一条运营商线路。FXS 原生口需中兴 SLIC/DAHDI 驱动（预留）。');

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
		'语音连接可配置：填写语音 VLAN 后保存，会自动生成 pon.<VLAN> 子接口 + voip DHCP 接口 + 到 SBC 网段的路由。归属域名与 SBC 服务器为 4 条线路共享。');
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

		// 4 条线路
		var acc = m.section(form.GridSection, 'line', '语音线路',
			'4 条线路对应 4 个电话口。每条线路填写：内部分机号 + 分机密码（话机/ATA 注册用）+ 固话号 + 运营商 IMS 鉴权账号密码。');
		acc.anonymous = true;
		acc.addremove = false;

		o = acc.option(form.Flag, 'enabled', '启用');
		o.default = o.enabled;

		o = acc.option(form.ListValue, 'mode', '类型');
		o.value('sip', 'SIP 中继/分机');
		o.value('fxs', 'FXS 原生口(预留)');
		o.default = 'sip';

		o = acc.option(form.Value, 'port', '电话口');
		o.datatype = 'uinteger';
		o.placeholder = '1';

		o = acc.option(form.Value, 'extension', '分机号');
		o.datatype = 'uinteger';
		o.placeholder = '601';

		o = acc.option(form.Value, 'name', '名称');
		o.datatype = 'string';
		o.placeholder = '电话口1';

		o = acc.option(form.Value, 'secret', '分机密码', '已加密存储，留空保持原密码。');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('voice', section_id, 'secret', value);
		};

		o = acc.option(form.Value, 'phone', '固话号码');
		o.datatype = 'string';
		o.placeholder = '+8659138288663';

		o = acc.option(form.Value, 'auth_user', '鉴权用户名');
		o.datatype = 'string';
		o.placeholder = '+8659138288663@fj.ims.chinaunicom.cn';

		o = acc.option(form.Value, 'password', '鉴权密码', '已加密存储，留空保持原密码。');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('voice', section_id, 'password', value);
		};

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
