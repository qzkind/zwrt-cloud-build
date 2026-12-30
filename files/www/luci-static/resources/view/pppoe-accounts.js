'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/pppoe-accounts',

	load() {
		return Promise.all([
			uci.load('pppoe-accounts'),
			L.resolveDefault(fs.exec_direct(this._svc, ['srv_status'], 'json'), {})
		]);
	},

	handleSaveApply(ev, mode) {
		var self = this;
		return this.handleSave(ev).then(function () {
			return ui.changes.apply(mode == '0');
		}).then(function () {
			return fs.exec_direct(self._svc, ['reload'], 'json');
		}).then(function (res) {
			var r = res || {};
			var msg = r.error || r.message || '账号与双栈配置已保存并重载 PPPoE 服务器';
			ui.addTimeLimitedNotification(null, E('p', msg), 3000, (r.ok === false) ? 'error' : 'info');
		}).catch(function (err) {
			ui.addTimeLimitedNotification(null, E('p', String(err)), 3000, 'error');
		});
	},

	_applyAction(action, ev) {
		var btn = ev.currentTarget;
		var self = this;
		btn.setAttribute('disabled', 'true');
		return fs.exec_direct(this._svc, [action], 'json')
			.then(function (res) {
				var r = res || {};
				var msg = r.error || r.message || '操作成功';
				ui.addTimeLimitedNotification(null, E('p', msg), 3000, (r.ok === false) ? 'error' : 'info');
				return self._refreshStatus();
			})
			.catch(function (err) { ui.addTimeLimitedNotification(null, E('p', String(err)), 3000, 'error'); })
			.finally(function () { btn.removeAttribute('disabled'); });
	},

	_refreshStatus() {
		var self = this;
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			var el = document.getElementById('pppoe-acct-status');
			if (el) {
				var s = st.server || {};
				var lines = [];
				lines.push('认证：' + (s.free_auth ? '免认证（任意账号可拨）' : '仅列表账号'));
				lines.push('双栈：' + (s.dual_stack ? 'IPv4/IPv6 已启用' : '仅 IPv4'));
				lines.push('地址池：' + s.localip + ' → ' + s.firstremoteip + '（' + s.maxsessions + ' 会话）');
				lines.push('账号数：' + (st.accounts || []).length);
				lines.push('在线数：' + (st.online || []).length);
				el.textContent = lines.join('\n');
			}
			var ow = document.getElementById('pppoe-online-wrap');
			if (ow) {
				ow.innerHTML = '';
				ow.appendChild(self._onlineTable(st));
			}
		});
	},

	_fmtTime(ts) {
		if (!ts) return '-';
		var d = new Date(ts * 1000);
		function p(n) { return (n < 10 ? '0' : '') + n; }
		return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
	},

	_onlineTable(st) {
		var online = (st && st.online) || [];
		var rows = online.map(function (e) {
			return E('tr', { 'class': 'cbi-section-table-row' }, [
				E('td', {}, e.username || '-'),
				E('td', {}, E('b', {}, e.remote_ip || '-')),
				E('td', {}, e.interface || '-'),
				E('td', {}, e.mac || '-'),
				E('td', {}, this._fmtTime(e.connect_time))
			]);
		}, this);
		var table = E('table', { 'class': 'cbi-section-table' }, [
			E('tr', { 'class': 'cbi-section-table-titles' }, [
				E('th', {}, '账号'),
				E('th', {}, '客户端 IP'),
				E('th', {}, '接口'),
				E('th', {}, '客户端 MAC'),
				E('th', {}, '上线时间')
			]),
			rows.length
				? rows
				: E('tr', {}, E('td', { 'colspan': '5', 'style': 'color:#9e9e9e' }, '暂无在线客户端'))
		]);
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '在线客户端'),
			table
		]);
	},

	_statusCard(st) {
		st = st || {};
		var s = st.server || {};
		var lines = [];
		lines.push('认证：' + (s.free_auth ? '免认证（任意账号可拨）' : '仅列表账号'));
		lines.push('双栈：' + (s.dual_stack ? 'IPv4/IPv6 已启用' : '仅 IPv4'));
		lines.push('地址池：' + s.localip + ' → ' + s.firstremoteip + '（' + s.maxsessions + ' 会话）');
		lines.push('账号数：' + (st.accounts || []).length);

		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, 'PPPoE 服务器状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '运行概览'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'pppoe-acct-status', 'style': 'white-space:pre-line' }, lines.join('\n'))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '配置控制'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'reload') }, '应用并重启 PPPoE 服务器'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'gen') }, '仅生成 pap-secrets')
				])
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		var m = new form.Map('pppoe-accounts', 'PPPoE 账号管理', '管理 PPPoE 拨号账号、免认证、IPv4/IPv6 双栈与服务器地址池。保存并应用后自动生成 pap-secrets、同步服务器设置并重载服务。');

		var s, o;

		// ---------- 服务器通用设置 ----------
		s = m.section(form.NamedSection, 'pppoe_accounts', 'pppoe_accounts', '服务器通用设置');
		o = s.option(form.Value, 'interface', '监听接口', 'PPPoE 服务器监听的接口（填逻辑接口名，如 lan / br-lan）。');
		o.datatype = 'string';
		o.placeholder = 'lan';
		o = s.option(form.Value, 'localip', '服务器本地地址', 'PPPoE 服务器端（本机）使用的 IP。');
		o.datatype = 'ip4addr';
		o = s.option(form.Value, 'firstremoteip', '客户端地址池起始', '分配给下挂拨号客户端的第一个 IP。');
		o.datatype = 'ip4addr';
		o = s.option(form.Value, 'maxsessions', '最大会话数', '允许同时建立的 PPPoE 会话总数。');
		o.datatype = 'uinteger';
		o.placeholder = '64';
		o = s.option(form.Value, 'ac_name', '服务名 (AC Name)', 'PPPoE 接入集中器名称，客户端可据此选择服务。');
		o.datatype = 'string';
		o = s.option(form.Value, 'mss', 'MSS', 'TCP 最大分段大小（字节）。');
		o.datatype = 'uinteger';
		o.placeholder = '1460';

		// ---------- 认证 ----------
		s = m.section(form.NamedSection, 'pppoe_accounts', 'pppoe_accounts', '认证设置');
		o = s.option(form.Flag, 'free_auth', '免认证', '开启后任意账号密码均可拨号（pap-secrets 写入 * * * *）。');
		o.default = o.enabled;

		// ---------- 拨号账号（表格） ----------
		s = m.section(form.GridSection, 'account', '拨号账号', '管理下挂设备的 PPPoE 拨号账号。免认证开启时忽略此列表；关闭时仅列表内账号可拨号。');
		s.anonymous = true;
		s.addremove = true;
		o = s.option(form.Value, 'name', '用户名');
		o.datatype = 'uciname';
		o.placeholder = 'guest';
		o = s.option(form.Value, 'password', '密码');
		o.datatype = 'string';
		o.placeholder = '123456';
		o = s.option(form.Flag, 'enabled', '启用');
		o.editable = true;
		o.default = o.enabled;
		o = s.option(form.Value, 'fixed_ip', '固定 IP（可选）', '为该账号固定分配一个 IP，留空则由地址池自动分配。');
		o.datatype = 'ip4addr';
		o.placeholder = '';

		// ---------- 双栈 ----------
		s = m.section(form.NamedSection, 'pppoe_accounts', 'pppoe_accounts', 'IPv4/IPv6 双栈');
		o = s.option(form.Flag, 'dual_stack', '启用双栈', '开启后 PPPoE 会话启用 IPv6CP，客户端同时获得 IPv4 与 IPv6。');
		o.default = o.enabled;
		o = s.option(form.Value, 'ipv6_prefix', 'IPv6 前缀', '分配给 PPPoE 客户端的全局 IPv6 前缀（例如 fd00:1::/64，或运营商分配的公网前缀）。');
		o.datatype = 'cidr6';
		o.placeholder = 'fd00:1::/64';
		o = s.option(form.Value, 'ipv6_local_ifid', '服务器接口标识', '服务器端 ppp 接口的 IPv6 接口标识（十六进制，用于 <前缀>::<ifid>）。');
		o.datatype = 'string';
		o.placeholder = '1';

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				E('div', { 'id': 'pppoe-online-wrap' }, this._onlineTable(st)),
				mapEl
			]);
		}, this));
	}
});
