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

	_refreshStatus() {
		var self = this;
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			self._st = st;
			var run = document.getElementById('voice-running');
			var pid = document.getElementById('voice-pid');
			var trunk = document.getElementById('voice-trunk');
			var trks = document.getElementById('voice-trunk-sum');
			var fxs = document.getElementById('voice-fxs');
			if (run) {
				run.textContent = st.running ? '运行中' : '已停止';
				run.style.color = st.running ? G : R;
			}
			if (pid) pid.textContent = st.pid || '-';
			if (trunk) trunk.innerHTML = self._trunkBadge(st);
			if (trks) trks.innerHTML = self._trunkSum(st.trunks || []);
			if (fxs) fxs.innerHTML = self._fxsBadge(st);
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

	// IMS 中继整体状态 + 启用/禁用按钮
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

	// 外线注册汇总（不逐条列，避免与下方配置重复）
	_trunkSum(ts) {
		var en = 0, reg = 0;
		for (var i = 0; i < ts.length; i++) {
			if (ts[i].enabled) { en++; if (ts[i].registered) reg++; }
		}
		if (en === 0) return '<span style="color:' + GR + '">未启用外线</span>';
		return '外线 <b>' + en + '</b> 路 · 已注册 <b style="color:' + (reg === en ? G : O) + '">' + reg + '</b> 路';
	},

	_fxsBadge(st) {
		if (st.fxs_driver)
			return this._badge('驱动已加载', G) + ' 原生电话口可用';
		return this._badge('驱动未加载', GR) + ' 原生电话口预留';
	},

	// 居中状态行
	_row(label, node) {
		return E('div', { 'class': 'cbi-value', 'style': 'display:flex;align-items:center;justify-content:center;gap:18px;padding:6px 0' }, [
			E('label', { 'class': 'cbi-value-title', 'style': 'font-weight:600;min-width:100px;text-align:right;color:#666' }, label),
			E('div', { 'class': 'cbi-value-field', 'style': 'flex:0 1 auto;text-align:left' }, node)
		]);
	},

	_statusCard(st) {
		st = st || {};
		var self = this;
		var w = self._wanLines(st);
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '服务状态'),
			this._row('运行状态', E('span', {
				'id': 'voice-running',
				'style': 'font-weight:bold;color:' + (st.running ? G : R)
			}, st.running ? '运行中' : '已停止')),
			this._row('IMS 中继', E('span', {
				'id': 'voice-trunk',
				'click': L.bind(this._onTrunkClick, this)
			}, self._trunkBadge(st))),
			this._row('外线状态', E('span', { 'id': 'voice-trunk-sum' }, self._trunkSum(st.trunks || []))),
			this._row('FXS 原生口', E('span', { 'id': 'voice-fxs' }, self._fxsBadge(st))),

			E('h3', {}, '网络状态'),
			this._row('语音接口', E('span', { 'id': 'voice-wan-iface' }, w.iface)),
			this._row('接口地址', E('span', { 'id': 'voice-wan-addr' }, w.addr)),
			this._row('SBC 连通', E('span', { 'id': 'voice-wan-sbc' }, w.sbc)),

			this._row('服务控制', E('div', {}, [
				E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'restart') }, '重启'),
				' ',
				E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'start') }, '启动'),
				' ',
				E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'stop') }, '停止')
			]))
		]);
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

		o = trk.option(form.Value, 'password', '鉴权密码', '已加密存储，留空保持原密码。');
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

		o = ext.option(form.Value, 'secret', '分机密码', '已加密存储，留空保持原密码。');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('voice', section_id, 'secret', value);
		};

		return m.render().then(L.bind(function (mapEl) {
			this._addPassToggles(mapEl);
			return E('div', { 'style': 'max-width:900px;margin:0 auto' }, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
