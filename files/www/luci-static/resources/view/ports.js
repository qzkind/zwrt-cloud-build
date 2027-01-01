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
			var olt = st.olt || {};
			if (olt.enabled)
				lines.push('OLT透传：' + olt.device + ' ← VLAN[' + (olt.vlan_ids || '') + ']');
			(st.vlans || []).forEach(function (v) {
				lines.push('VLAN' + v.vlan_id + '(' + v.ipaddr + ')：' + (v.enabled ? (v.up == '1' ? 'UP' : 'DOWN') : '停用') + (v.dhcp ? ' DHCP' : '') + (v.pppoe ? ' PPPoE' : ''));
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
		var olt = st.olt || {};
		if (olt.enabled)
			lines.push('OLT透传：' + olt.device + ' ← VLAN[' + (olt.vlan_ids || '') + ']');
		(st.vlans || []).forEach(function (v) {
			lines.push('VLAN' + v.vlan_id + '(' + v.ipaddr + ')：' + (v.enabled ? (v.up == '1' ? 'UP' : 'DOWN') : '停用') + (v.dhcp ? ' DHCP' : '') + (v.pppoe ? ' PPPoE' : ''));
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
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'gen_network') }, '仅生成 network'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button', 'click': function () { window.open('/cgi-bin/luci/admin/system/ttyd/ttyd', '_blank'); } }, '设备终端 / Telnet')
				])
			])
		]);
	},

	// 运营商预设一键切换卡片
	_opProfileCard() {
		var self = this;
		var ops = [];
		try {
			var secs = uci.sections('ports', 'operator') || [];
			for (var i = 0; i < secs.length; i++) {
				var key = secs[i]['name'];
				var label = secs[i]['label'] || key;
				if (key) ops.push({ key: key, label: label });
			}
		} catch (e) {}

		var sel = E('select', { 'class': 'cbi-input-select', 'id': 'ports-op-profile' });
		for (var k = 0; k < ops.length; k++)
			sel.appendChild(E('option', { 'value': ops[k].key }, ops[k].label));

		var btn = E('button', {
			'class': 'cbi-button cbi-button-action important',
			'type': 'button',
			'click': function (ev) {
				ev.preventDefault();
				var el = document.getElementById('ports-op-profile');
				var op = el ? el.value : '';
				if (!op) { ui.addTimeLimitedNotification(null, E('p', '请先选择运营商'), 3000, 'error'); return; }
				var label = (el.selectedIndex >= 0 && el.options[el.selectedIndex]) ? el.options[el.selectedIndex].textContent : op;
				var wanInput = E('input', {
					'type': 'text', 'id': 'ports-wanpass', 'class': 'cbi-input-text',
					'style': 'width:100%', 'autocomplete': 'off',
					'placeholder': '留空则保留现有宽带密码'
				});
				var sipInput = E('input', {
					'type': 'text', 'id': 'ports-sippass', 'class': 'cbi-input-text',
					'style': 'width:100%', 'autocomplete': 'off',
					'placeholder': '新运营商外线 SIP 鉴权密码(建议填写)'
				});
				ui.showModal(E('h4', {}, '切换到运营商「' + label + '」'), [
					E('p', {}, '将自动替换: 上网 VLAN/账号、ITV VLAN、语音 VLAN、IMS 域/SBC、PON 上行模式与 LOID 注册参数; 原有外线全部删除并按预设号码重建一路(电话口1), 需要多路请切换后到语音页自行添加。'),
					E('p', {}, [ '宽带 PPPoE 密码: ', wanInput ]),
					E('p', {}, [ '外线 SIP 鉴权密码: ', sipInput ]),
					E('p', { 'class': 'text-muted' }, '密码类数据均由你手动输入, 设备端加密存储; PON 模式切换后光口会重新注册(约 1-2 分钟), 整体耗时约 2 分钟, 期间网络与语音中断。'),
					E('div', { 'class': 'right' }, [
						E('button', { 'class': 'btn', 'click': ui.hideModal }, '取消'),
						' ',
						E('button', { 'class': 'cbi-button cbi-button-action important', 'click': function () {
							ui.hideModal();
							btn.setAttribute('disabled', 'true');
							fs.exec_direct(self._svc, ['apply_profile', op, wanInput.value || '', sipInput.value || ''], 'json')
								.then(function (res) {
									var r = res || {};
									ui.addTimeLimitedNotification(null, E('p', r.error || r.message || '已切换'), 15000, (r.ok === false) ? 'error' : 'info');
									return self._refreshStatus();
								})
								.catch(function (err) { ui.addTimeLimitedNotification(null, E('p', String(err)), 15000, 'error'); })
								.finally(function () { btn.removeAttribute('disabled'); });
						} }, '确认切换')
					])
				]);
			}
		}, '一键切换运营商');

		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '运营商预设'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '一键切换'),
				E('div', { 'class': 'cbi-value-field' }, [sel, ' ', btn])
			]),
			E('div', { 'class': 'cbi-value-description' }, '选择运营商后自动写入：上网 VLAN + 宽带账号密码、语音 VLAN + IMS 参数、ITV VLAN，并重载网络 + 重启语音服务。预设数据在下方「运营商预设」表格里维护。')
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

		// ---------- ITV ----------
		s = m.section(form.NamedSection, 'itv', 'itv', 'ITV 业务 VLAN');
		o = s.option(form.Value, 'vlan_id', 'ITV VLAN', 'ITV 走路由模式（DHCP，不抢默认路由）。留空则不生成 ITV 接口。');
		o.datatype = 'range(1,4094)';
		o.placeholder = '45';

		// ---------- 运营商预设 ----------
		s = m.section(form.GridSection, 'operator', '运营商预设', '预设各运营商的上网/语音/ITV 通道参数，配合顶部「一键切换」使用。标识(name)须唯一。');
		s.anonymous = true;
		s.addremove = true;
		o = s.option(form.Value, 'name', '标识');
		o.datatype = 'string';
		o.placeholder = 'telecom';
		o = s.option(form.Value, 'label', '显示名');
		o.datatype = 'string';
		o.placeholder = '电信';
		o = s.option(form.Value, 'wan_vlan', '上网 VLAN');
		o.datatype = 'range(1,4094)';
		o.placeholder = '41';
		o = s.option(form.ListValue, 'wan_proto', '上网协议');
		o.value('pppoe', 'PPPoE');
		o.value('dhcp', 'DHCP');
		o.value('static', '静态 IP');
		o.default = 'pppoe';
		o = s.option(form.Value, 'wan_user', '宽带账号');
		o.datatype = 'string';
		o = s.option(form.Value, 'wan_pass', '宽带密码');
		o.datatype = 'string';
		o = s.option(form.Value, 'voice_vlan', '语音 VLAN');
		o.datatype = 'range(1,4094)';
		o.placeholder = '43';
		o = s.option(form.Value, 'phone', '外线固话号');
		o.datatype = 'string';
		o.placeholder = '+86xxxxxxxxxxx';
		o = s.option(form.Value, 'auth_user', 'IMS 鉴权账号');
		o.datatype = 'string';
		o.placeholder = 'xxx@ims.xxx.com';
		o = s.option(form.Value, 'realm', 'IMS 归属域');
		o.datatype = 'string';
		o.placeholder = 'xx.ims.chinaunicom.cn';
		o = s.option(form.Value, 'proxy', 'IMS SBC 地址');
		o.datatype = 'string';
		o.placeholder = '172.16.0.17';
		o = s.option(form.Value, 'port', 'IMS 端口');
		o.datatype = 'range(1,65535)';
		o.placeholder = '5060';
		o = s.option(form.Value, 'itv_vlan', 'ITV VLAN');
		o.datatype = 'range(1,4094)';
		o.placeholder = '45';
		o = s.option(form.Value, 'mgmt_vlan', '网管 VLAN');
		o.datatype = 'range(1,4094)';
		o = s.option(form.Value, 'multicast_vlan', '组播 VLAN');
		o.datatype = 'range(1,4094)';
		o = s.option(form.ListValue, 'uplink_mode', '上行模式', 'PON 光口的注册制式, 切换时自动下发到光口并热重载。');
		o.value('10gepon_asym', '10G EPON');
		o.value('xgpon', 'XGPON');
		o.value('xgspon', 'XGSPON');
		o.value('gpon', 'GPON');
		o.value('epon', 'EPON');
		o.default = 'xgpon';
		o = s.option(form.ListValue, 'auth_mode', '注册方式');
		o.value('loid_password', 'LOID+密码');
		o.value('loid', '仅 LOID');
		o.default = 'loid_password';
		o = s.option(form.Value, 'loid', 'LOID', '光口注册 LOID 号。');
		o.datatype = 'string';
		o = s.option(form.Value, 'loid_password', 'LOID 密码', '注册方式为「仅 LOID」时留空。密码类数据请自行输入维护。');
		o.datatype = 'string';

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

		// ---------- OLT 透传 ----------
		s = m.section(form.NamedSection, 'olt', 'olt', 'OLT 透传（PON 全 VLAN → OLT）');
		o = s.option(form.Flag, 'enabled', '启用', '开启后，把 PON 光口承载的多个业务 VLAN 原样（带 tag）透传给接 OLT 的口，由下游 OLT 继续分发光路。');
		o.editable = true;
		o = s.option(form.ListValue, 'device', '接 OLT 的口', '选择接下游 OLT 的物理口（lan1~lan4 DSA 交换机口）。启用后该口会从 LAN 网桥移出，专用于透传。');
		o.value('lan1', 'LAN1');
		o.value('lan2', 'LAN2');
		o.value('lan3', 'LAN3');
		o.value('lan4', 'LAN4');
		o.default = 'lan4';
		o = s.option(form.ListValue, 'mode', '透传方式');
		o.value('trunk', 'Trunk（带 tag 透传）');
		o.default = 'trunk';
		o = s.option(form.Value, 'vlan_ids', '透传 VLAN 列表', '要透传给 OLT 的 PON 业务 VLAN ID（逗号分隔，同名透传）。受硬件 L2 桥上限约束，建议不超过 4 个。');
		o.datatype = 'string';
		o.placeholder = '41,45,140';

		// ---------- LAN 多 VLAN ----------
		s = m.section(form.GridSection, 'vlan', 'LAN 多 VLAN（DHCP / PPPoE 按 VLAN）', '在 br-lan 上划分多个业务 VLAN，每个 VLAN 可独立开启 DHCP 服务器与 PPPoE 服务器（不同网段）。下游设备在该口上以带 tag 的方式接入对应 VLAN。');
		s.anonymous = true;
		s.addremove = true;
		o = s.option(form.Flag, 'enabled', '启用');
		o.editable = true;
		o = s.option(form.Value, 'vlan_id', 'VLAN ID');
		o.datatype = 'range(2,4094)';
		o.placeholder = '30';
		o = s.option(form.Value, 'name', '接口名', '默认 vlan<vlan_id>，用于 network/dhcp/pppoe 段命名。');
		o.datatype = 'uciname';
		o.placeholder = 'vlan30';
		o = s.option(form.Value, 'ipaddr', '网关 IP', '该 VLAN 接口的 IP，也是 DHCP 服务器下发的网关。');
		o.datatype = 'ip4addr';
		o.placeholder = '192.168.30.1';
		o = s.option(form.Value, 'netmask', '子网掩码');
		o.datatype = 'ip4addr';
		o.placeholder = '255.255.255.0';
		o = s.option(form.Flag, 'dhcp', '开启 DHCP 服务器');
		o.editable = true;
		o = s.option(form.Value, 'dhcp_start', 'DHCP 起始');
		o.datatype = 'uinteger';
		o.placeholder = '100';
		o = s.option(form.Value, 'dhcp_limit', 'DHCP 数量');
		o.datatype = 'uinteger';
		o.placeholder = '150';
		o = s.option(form.Value, 'leasetime', '租约时长');
		o.datatype = 'string';
		o.placeholder = '12h';
		o = s.option(form.Flag, 'pppoe', '开启 PPPoE 服务器');
		o.editable = true;
		o = s.option(form.Value, 'pppoe_localip', 'PPPoE 本端 IP', 'PPPoE 服务器本端地址，须独立网段，与网关 IP 错开。');
		o.datatype = 'ip4addr';
		o.placeholder = '192.168.130.1';
		o = s.option(form.Value, 'pppoe_firstip', 'PPPoE 客户端起始 IP', 'PPPoE 服务器分配给客户端的第一个地址。');
		o.datatype = 'ip4addr';
		o.placeholder = '192.168.130.2';

		return m.render().then(L.bind(function (mapEl) {
			var card = this._opProfileCard();
			// 下拉框联动当前运营商(voice.ims.op), 切换后显示当前生效项
			var sel = card.querySelector ? card.querySelector('#ports-op-profile') : null;
			if (sel && st && st.current_op)
				sel.value = st.current_op;
			return E('div', {}, [
				this._statusCard(st),
				card,
				mapEl
			]);
		}, this));
	}
});
