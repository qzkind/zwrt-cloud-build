'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/flowctl',

	load() {
		return Promise.all([
			uci.load('flowctl'),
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
			var msg = r.error || r.message || '流控配置已保存并应用（mwan3 已重载）';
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
			var el = document.getElementById('flowctl-status');
			if (el) {
				var mode = st.mode == 'backup' ? '主备切换' : '负载均衡';
				var wans = (st.wans || []).map(function (w) { return w.wan; }).join(', ');
				el.textContent = '模式：' + mode + '；参与 WAN：' + (wans || '未配置') + '；mwan3：' + (st.mwan3_running ? '运行中' : '未运行');
			}
		});
	},

	_statusCard(st) {
		st = st || {};
		var mode = st.mode == 'backup' ? '主备切换' : '负载均衡';
		var wans = (st.wans || []).map(function (w) { return w.wan; }).join(', ');
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '流控状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '当前策略'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'flowctl-status', 'style': 'font-weight:bold' },
						'模式：' + mode + '；参与 WAN：' + (wans || '未配置') + '；mwan3：' + (st.mwan3_running ? '运行中' : '未运行'))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '配置控制'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'apply') }, '应用流控'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'gen') }, '仅生成 mwan3 配置')
				])
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		var m = new form.Map('flowctl', '流控与分流', '多 WAN 出口的链路聚合 / 主备切换，以及按源 IP（下挂 PPPoE 账号）或目标 IP/端口 指定 WAN 出口。基于 mwan3 策略路由。');

		var s, o;

		s = m.section(form.NamedSection, 'flowctl', 'flowctl', '聚合 / 主备');
		o = s.option(form.ListValue, 'mode', '工作模式');
		o.value('loadbalance', '负载均衡（多 WAN 聚合）');
		o.value('backup', '主备切换（故障自动切换）');
		o.default = 'loadbalance';
		o = s.option(form.Flag, 'sticky', '会话保持', '同一连接保持固定出口，避免会话中断。');
		o.default = o.enabled;
		o = s.option(form.DynamicList, 'wan', '参与出口的 WAN', '对应接口管理里的 WAN 接口名（如 wan2、wan3）。可添加多条。');
		o.datatype = 'string';
		o.placeholder = 'wan2';

		s = m.section(form.GridSection, 'rule', '分流规则', '按源 IP（下挂 PPPoE 账号分配的网段/地址）、目标 IP 或目标端口，把流量指定到某个 WAN 出口。');
		s.anonymous = true;
		s.addremove = true;
		o = s.option(form.Value, 'name', '规则名');
		o.datatype = 'uciname';
		o.placeholder = 'rule1';
		o = s.option(form.Flag, 'enabled', '启用');
		o.editable = true;
		o = s.option(form.Value, 'src_ip', '源 IP / 网段', '例如 192.168.20.0/24 或单个 IP。');
		o.datatype = 'string';
		o = s.option(form.Value, 'dest_ip', '目标 IP / 网段');
		o.datatype = 'string';
		o = s.option(form.Value, 'dest_port', '目标端口');
		o.datatype = 'port';
		o = s.option(form.ListValue, 'proto', '协议');
		o.value('all', '全部');
		o.value('tcp', 'TCP');
		o.value('udp', 'UDP');
		o.default = 'all';
		o = s.option(form.Value, 'wan', '指定出口 WAN', '例如 wan2。');
		o.datatype = 'string';
		o.placeholder = 'wan2';

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
