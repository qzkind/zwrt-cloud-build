'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/vpn',

	load() {
		return Promise.all([
			uci.load('vpn'),
			L.resolveDefault(fs.exec_direct(this._svc, ['srv_status'], 'json'), {})
		]);
	},

	handleSaveApply(ev, mode) {
		var self = this;
		return this.handleSave(ev).then(function () {
			return ui.changes.apply(mode == '0');
		}).then(function () {
			return fs.exec_direct(self._svc, ['restart'], 'json');
		}).then(function (res) {
			var r = res || {};
			var msg = r.error || r.message || 'VPN 配置已保存并应用';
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
		var names = { wireguard: 'WireGuard', openvpn: 'OpenVPN', ipsec: 'IPsec', pptp: 'PPTP' };
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			Object.keys(names).forEach(function (k) {
				var el = document.getElementById('vpn-' + k);
				if (el) {
					var s = st[k] || {};
					var text, color;
					if (s.enabled) {
						text = s.running ? '运行中' : '已停止';
						color = s.running ? '#4CAF50' : '#FF9800';
					} else {
						text = '未启用';
						color = '#9E9E9E';
					}
					el.textContent = names[k] + '：' + text;
					el.style.color = color;
				}
			});
		});
	},

	_statusCard(st) {
		st = st || {};
		var names = { wireguard: 'WireGuard', openvpn: 'OpenVPN', ipsec: 'IPsec', pptp: 'PPTP' };
		var rows = [];
		Object.keys(names).forEach(function (k) {
			var s = st[k] || {};
			var text, color;
			if (s.enabled) {
				text = s.running ? '运行中' : '已停止';
				color = s.running ? '#4CAF50' : '#FF9800';
			} else {
				text = '未启用';
				color = '#9E9E9E';
			}
			rows.push(E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, names[k]),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', {
						'id': 'vpn-' + k,
						'style': 'font-weight:bold;color:' + color
					}, names[k] + '：' + text)
				])
			]));
		});

		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '服务状态'),
			rows,
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '服务控制'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'restart') }, '重启'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'start') }, '启动'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'stop') }, '停止')
				])
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		var m = new form.Map('vpn', 'VPN 服务', '统一管理 WireGuard / OpenVPN / IPsec / PPTP 四种 VPN。保存并应用后自动生成后端配置并启动。账号统一使用「用户名:密码」格式。');

		var s, o;

		// ---------- WireGuard ----------
		s = m.section(form.NamedSection, 'wireguard', 'wireguard', 'WireGuard');
		o = s.option(form.Flag, 'enabled', '启用 WireGuard');
		o.default = o.disabled;
		o = s.option(form.Value, 'listen_port', '监听端口');
		o.datatype = 'port';
		o.placeholder = '51820';
		o = s.option(form.Value, 'bind_interface', '绑定接口', '留空监听所有接口；可填 lan / wan 等接口名。');
		o.datatype = 'string';
		o = s.option(form.Value, 'address', '隧道地址', '服务端 wg0 接口的地址/前缀。');
		o.datatype = 'cidr4';
		o.placeholder = '10.253.0.1/24';
		o = s.option(form.Value, 'mtu', 'MTU');
		o.datatype = 'uinteger';
		o.placeholder = '1420';
		o = s.option(form.DynamicList, 'peer', '对端列表', '格式：名称:公钥:允许IPs(逗号分隔)。公钥来自客户端 wg pubkey。');
		o.datatype = 'string';
		o.placeholder = 'peer1:<publickey>:10.253.0.2/32';

		// ---------- OpenVPN ----------
		s = m.section(form.NamedSection, 'openvpn', 'openvpn', 'OpenVPN');
		o = s.option(form.Flag, 'enabled', '启用 OpenVPN');
		o.default = o.disabled;
		o = s.option(form.ListValue, 'proto', '传输协议');
		o.value('udp', 'UDP');
		o.value('tcp', 'TCP');
		o.default = 'udp';
		o = s.option(form.Value, 'port', '监听端口');
		o.datatype = 'port';
		o.placeholder = '1194';
		o = s.option(form.Value, 'bind_interface', '绑定接口', '留空监听所有接口（0.0.0.0）。');
		o.datatype = 'string';
		o = s.option(form.Value, 'network', 'VPN 网段');
		o.datatype = 'ip4addr';
		o.placeholder = '10.8.0.0';
		o = s.option(form.Value, 'netmask', '子网掩码');
		o.datatype = 'ip4addr';
		o.placeholder = '255.255.255.0';
		o = s.option(form.Value, 'dns', '推送 DNS');
		o.datatype = 'ip4addr';
		o.placeholder = '10.8.0.1';
		o = s.option(form.Value, 'cipher', '加密算法');
		o.datatype = 'string';
		o.placeholder = 'AES-256-GCM';
		o = s.option(form.DynamicList, 'account', '拨号账号', '格式：用户名:密码（用于客户端用户名密码认证）。');
		o.datatype = 'string';
		o.placeholder = 'vpnuser:changeme';

		// ---------- IPsec ----------
		s = m.section(form.NamedSection, 'ipsec', 'ipsec', 'IPsec (IKEv1 + PSK + Xauth)');
		o = s.option(form.Flag, 'enabled', '启用 IPsec');
		o.default = o.disabled;
		o = s.option(form.Value, 'bind_interface', '绑定接口', '留空使用 %any（监听所有接口）。');
		o.datatype = 'string';
		o = s.option(form.Value, 'address', '客户端地址池', '分配给 IPsec 客户端的网段。');
		o.datatype = 'cidr4';
		o.placeholder = '10.10.10.0/24';
		o = s.option(form.Value, 'dns', 'DNS');
		o.datatype = 'ip4addr';
		o.placeholder = '10.10.10.1';
		o = s.option(form.Value, 'psk', '预共享密钥 (PSK)', '所有客户端共享，用于 IKE 认证。');
		o.datatype = 'string';
		o.placeholder = 'changeme';
		o = s.option(form.DynamicList, 'account', 'Xauth 账号', '格式：用户名:密码（客户端二次认证）。');
		o.datatype = 'string';
		o.placeholder = 'vpnuser:changeme';

		// ---------- PPTP ----------
		s = m.section(form.NamedSection, 'pptp', 'pptp', 'PPTP');
		o = s.option(form.Flag, 'enabled', '启用 PPTP');
		o.default = o.disabled;
		o = s.option(form.Value, 'bind_interface', '绑定接口', '留空监听所有接口。');
		o.datatype = 'string';
		o = s.option(form.Value, 'localip', '服务器地址');
		o.datatype = 'ip4addr';
		o.placeholder = '10.9.0.1';
		o = s.option(form.Value, 'remoteip', '客户端地址池', '格式：起始-结束，例如 10.9.0.10-100。');
		o.datatype = 'string';
		o.placeholder = '10.9.0.10-100';
		o = s.option(form.Value, 'dns', 'DNS');
		o.datatype = 'ip4addr';
		o.placeholder = '10.9.0.1';
		o = s.option(form.DynamicList, 'account', '拨号账号', '格式：用户名:密码。');
		o.datatype = 'string';
		o.placeholder = 'vpnuser:changeme';

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
