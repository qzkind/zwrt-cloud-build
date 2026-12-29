'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/speedtest',

	load() {
		return Promise.all([
			uci.load('speedtest'),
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
			var msg = r.error || r.message || '配置已保存并应用';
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
			.catch(function (err) {
				ui.addTimeLimitedNotification(null, E('p', String(err)), 3000, 'error');
			})
			.finally(function () {
				btn.removeAttribute('disabled');
			});
	},

	_refreshStatus() {
		var self = this;
		return fs.exec_direct(this._svc, ['srv_status'], 'json').then(function (st) {
			st = st || {};
			var run = document.getElementById('speedtest-running');
			var pid = document.getElementById('speedtest-pid');
			var list = document.getElementById('speedtest-instances');
			if (run) {
				run.textContent = st.running ? '运行中' : '已停止';
				run.style.color = st.running ? '#4CAF50' : '#F44336';
			}
			if (pid) pid.textContent = st.pid || '-';
			if (list) {
				var insts = st.instances || [];
				var html = '';
				for (var i = 0; i < insts.length; i++) {
					var it = insts[i];
					html += '实例 #' + it.index + '：IPv4 ' + it.ipv4_port +
						' / IPv6 ' + it.ipv6_port +
						' / 心跳 ' + it.heartbeat_port;
					if (i < insts.length - 1) html += '\n';
				}
				list.textContent = html || '（未配置端口）';
			}
		});
	},

	_statusCard(st) {
		st = st || {};
		var insts = st.instances || [];
		var portLines = [];
		for (var i = 0; i < insts.length; i++) {
			var it = insts[i];
			portLines.push('实例 #' + it.index + '：IPv4 ' + it.ipv4_port +
				' / IPv6 ' + it.ipv6_port + ' / 心跳 ' + it.heartbeat_port);
		}
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '服务状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '运行状态'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', {
						'id': 'speedtest-running',
						'style': 'font-weight:bold;color:' + (st.running ? '#4CAF50' : '#F44336')
					}, st.running ? '运行中' : '已停止')
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '进程 PID'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'speedtest-pid' }, st.pid || '-') ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '监听实例'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'speedtest-instances', 'style': 'white-space:pre-line' }, portLines.join('\n') || '（未配置端口）')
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
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		var m = new form.Map('speedtest', '测速服务器', 'BTSSVDownService 测速服务配置。每个 IPv4 端口对应一个独立测速实例，可同时提供多端口测速。');

		var s = m.section(form.NamedSection, 'speedtest', 'speedtest', '服务配置');
		var o;

		o = s.option(form.Flag, 'enabled', '启用测速', '开机自启并在保存后自动应用。');
		o.default = o.enabled;

		o = s.option(form.DynamicList, 'ipv4_port', 'IPv4 服务端口',
			'每个端口一个独立测速实例；点「添加」可增加多个端口同时测速。' +
			'每个实例的 IPv6 端口 = IPv4-1、心跳端口 = IPv4-2（原厂连号关系），' +
			'因此各 IPv4 端口之间请至少间隔 3 以避免重叠。');
		o.datatype = 'port';
		o.placeholder = '16039';

		o = s.option(form.Value, 'parallel', '并发数 (ParallelCount)');
		o.datatype = 'uinteger';
		o.placeholder = '512';

		o = s.option(form.Value, 'package_size', '下载包大小 (VDownPackageSize)');
		o.datatype = 'uinteger';
		o.placeholder = '40960';

		o = s.option(form.Value, 'package_count', '下载包数量 (VDownPackageCount)');
		o.datatype = 'uinteger';
		o.placeholder = '256000';

		o = s.option(form.Value, 'overtime', '超时时间 (OverTime, 秒)');
		o.datatype = 'uinteger';
		o.placeholder = '30';

		o = s.option(form.Flag, 'use_old_interface', '使用旧接口 (UseOldInterface)');
		o.default = o.enabled;

		o = s.option(form.Value, 'remote_url', '远端认证 URL (RemoteUrl)');
		o.datatype = 'string';
		o.placeholder = 'http://121.207.224.9:16983/btss_ifc_auth/IAuthUnifyService.ws';

		o = s.option(form.Value, 'version', '版本号 (Version)');
		o.datatype = 'string';
		o.placeholder = '1.0.1907.0311';

		o = s.option(form.Value, 'bind_interface', '绑定接口', '留空监听所有接口；可填 lan / lan1 / br-lan 等。');
		o.datatype = 'string';

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
