'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/ports',

	load() {
		return Promise.all([
			uci.load('ports'),
			L.resolveDefault(fs.exec_direct(this._svc, ['srv_status'], 'json'), {})
		]);
	},

	handleSaveApply(ev, mode) {
		var self = this;
		return this.handleSave(ev).then(function () {
			return ui.changes.apply(mode == '0');
		}).then(function () {
			return fs.exec_direct(self._svc, ['apply'], 'json');
		}).then(function (res) {
			var r = res || {};
			var msg = r.error || r.message || '接口配置已保存并应用（已重载网络）';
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
			var lines = [];
			(st.ports || []).forEach(function (p) {
				var role = { lan: 'LAN', wan: 'WAN', unused: '未使用' }[p.role] || p.role;
				var link = (p.carrier == '1') ? 'UP' : 'DOWN';
				var spd = p.speed && p.speed != '0' ? ' ' + p.speed + 'M' : '';
				lines.push(p.name + '：' + role + ' [' + link + spd + ']');
			});
			var pon = st.pon || {};
			lines.push('PON：' + (pon.carrier == '1' ? '光路UP' : '无光') + ' / ' + (pon.mode == 'bridge' ? '桥接' : '路由'));
			(wans = st.wans || []).forEach(function (w) {
				lines.push(w.name + '(' + w.device + ')：' + (w.enabled ? (w.up == '1' ? '在线' : '离线') : '停用'));
			});
			var el = document.getElementById('ports-status');
			if (el) el.textContent = lines.join('\n');
		});
	},

	_statusCard(st) {
		st = st || {};
		var lines = [];
		(st.ports || []).forEach(function (p) {
			var role = { lan: 'LAN', wan: 'WAN', unused: '未使用' }[p.role] || p.role;
			var link = (p.carrier == '1') ? 'UP' : 'DOWN';
			var spd = p.speed && p.speed != '0' ? ' ' + p.speed + 'M' : '';
			lines.push(p.name + '：' + role + ' [' + link + spd + ']');
		});
		var pon = st.pon || {};
		lines.push('PON：' + (pon.carrier == '1' ? '光路UP' : '无光') + ' / ' + (pon.mode == 'bridge' ? '桥接' : '路由'));
		(st.wans || []).forEach(function (w) {
			lines.push(w.name + '(' + w.device + ')：' + (w.enabled ? (w.up == '1' ? '在线' : '离线') : '停用'));
		});

		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '接口状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '端口 / WAN 概览'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'ports-status', 'style': 'white-space:pre-line' }, lines.join('\n'))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '配置控制'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'apply') }, '应用接口配置'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'gen_network') }, '仅生成 network')
				])
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		var m = new form.Map('ports', '接口管理', '统一配置物理端口角色（LAN/WAN）、PON 光口的 VLAN 与路由/桥接模式、以及多 WAN 上行。');

		var s, o;

		// ---------- 端口角色 ----------
		s = m.section(form.GridSection, 'port', '端口角色', '每个物理口可设为 LAN（加入 br-lan 网桥）、WAN（独立上行口）或未使用。');
		s.anonymous = true;
		s.addremove = false;
		o = s.option(form.Value, 'name', '端口');
		o.readonly = true;
		o = s.option(form.ListValue, 'role', '角色');
		o.value('lan', 'LAN');
		o.value('wan', 'WAN');
		o.value('unused', '未使用');
		o.default = 'lan';

		// ---------- PON ----------
		s = m.section(form.NamedSection, 'pon', 'pon', 'PON 光口');
		o = s.option(form.ListValue, 'mode', '接口模式');
		o.value('route', '路由（本机拨号/NAT）');
		o.value('bridge', '桥接（透传下游拨号）');
		o.default = 'route';
		o = s.option(form.ListValue, 'vlan_mode', 'VLAN 模式');
		o.value('tag', 'TAG（打标签）');
		o.value('untag', 'UNTAG（去标签）');
		o.value('transparent', '全透（透明）');
		o.default = 'tag';
		o = s.option(form.Value, 'vlan_id', 'VLAN ID', 'TAG 模式时的业务 VLAN（例如上网 140、IPTV 45）。');
		o.datatype = 'range(1,4094)';
		o.placeholder = '140';
		o = s.option(form.ListValue, 'proto', '上行协议', '路由模式下的拨号/取址协议。');
		o.value('pppoe', 'PPPoE');
		o.value('dhcp', 'DHCP');
		o.value('static', '静态 IP');
		o.default = 'pppoe';
		o = s.option(form.Value, 'username', '拨号账号');
		o.datatype = 'string';
		o = s.option(form.Value, 'password', '拨号密码');
		o.datatype = 'string';
		o = s.option(form.Value, 'metric', '路由优先级 (metric)', '数值越小越优先。');
		o.datatype = 'uinteger';
		o.placeholder = '10';
		o = s.option(form.Value, 'ipaddr', '静态 IP', '仅 proto=static 时使用。');
		o.datatype = 'ip4addr';
		o = s.option(form.Value, 'netmask', '静态掩码');
		o.datatype = 'ip4addr';
		o = s.option(form.Value, 'gateway', '静态网关');
		o.datatype = 'ip4addr';

		// ---------- 多 WAN ----------
		s = m.section(form.GridSection, 'wan', '多 WAN（额外上行）', '把某个 LAN 口或 VLAN 子接口作为额外 WAN 上行，配合流控面板实现主备/负载均衡/分流。');
		s.anonymous = true;
		s.addremove = true;
		o = s.option(form.Value, 'name', '接口名');
		o.datatype = 'uciname';
		o.placeholder = 'wan3';
		o = s.option(form.Flag, 'enabled', '启用');
		o.editable = true;
		o = s.option(form.Value, 'device', '绑接口', '物理口（如 lan1）或 VLAN 子接口（如 br-lan.30）。');
		o.datatype = 'string';
		o = s.option(form.ListValue, 'proto', '协议');
		o.value('pppoe', 'PPPoE');
		o.value('dhcp', 'DHCP');
		o.value('static', '静态 IP');
		o.default = 'pppoe';
		o = s.option(form.Value, 'username', '账号');
		o.datatype = 'string';
		o = s.option(form.Value, 'password', '密码');
		o.datatype = 'string';
		o = s.option(form.Value, 'metric', '优先级 (metric)');
		o.datatype = 'uinteger';

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
