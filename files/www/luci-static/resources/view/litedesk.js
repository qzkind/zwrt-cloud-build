'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/litedesk',

	load() {
		return Promise.all([
			uci.load('litedesk'),
			L.resolveDefault(fs.exec_direct(this._svc, ['srv_status'], 'json'), {})
		]);
	},

	handleSaveApply(ev, mode) {
		var self = this;
		return this.handleSave(ev).then(function () {
			return ui.changes.apply(mode == '0');
		}).then(function () {
			return fs.exec_direct(self._svc, ['restart']);
		}).then(function () {
			ui.addTimeLimitedNotification(null, E('p', '配置已保存并应用'), 3000, 'info');
			return self._refreshStatus();
		}).catch(function (err) {
			ui.addTimeLimitedNotification(null, E('p', String(err)), 3000, 'error');
		});
	},

	_applyAction(action, ev) {
		var btn = ev.currentTarget;
		var self = this;
		btn.setAttribute('disabled', 'true');
		return fs.exec_direct(this._svc, [action])
			.then(function () {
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
			var el;
			el = document.getElementById('ld-running');
			if (el) {
				el.textContent = st.running ? '运行中' : '已停止';
				el.style.color = st.running ? '#4CAF50' : '#F44336';
			}
			el = document.getElementById('ld-pid');
			if (el) el.textContent = st.pid || '-';
			el = document.getElementById('ld-port');
			if (el) el.textContent = st.port || '-';
			el = document.getElementById('ld-accounts');
			if (el) el.textContent = st.accounts || '0';
			el = document.getElementById('ld-devices');
			if (el) el.textContent = st.devices || '0';
			el = document.getElementById('ld-adminhint');
			if (el) el.textContent = st.admin_pass_hint || (st.admin_pass_set ? '（已固定）' : '（未生成）');
		});
	},

	_statusCard(st) {
		st = st || {};
		var statusText = st.running ? '运行中' : '已停止';
		var statusColor = st.running ? '#4CAF50' : '#F44336';
		var adminLink = E('a', {
			'href': st.lan_url || 'http://' + (window.location.hostname || '192.168.1.1') + ':' + (st.port || '27800') + '/admin',
			'target': '_blank',
			'rel': 'noopener',
			'class': 'cbi-button cbi-button-action'
		}, '打开管理后台');

		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '服务状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '运行状态'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'ld-running', 'style': 'font-weight:bold;color:' + statusColor }, statusText)
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '进程 PID'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'ld-pid' }, st.pid || '-') ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '监听端口'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'ld-port' }, st.port || '-') ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '账号 / 设备'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'ld-accounts' }, st.accounts || '0'),
					' 个账号 / ',
					E('span', { 'id': 'ld-devices' }, st.devices || '0'),
					' 台设备'
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '当前管理密码'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'ld-adminhint', 'style': 'font-family:monospace' },
						st.admin_pass_hint || (st.admin_pass_set ? '（已固定，见下方配置）' : '（未生成）'))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '管理后台'),
				E('div', { 'class': 'cbi-value-field' }, [ adminLink ])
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
		var m = new form.Map('litedesk', 'LiteDesk 远程桌面',
			'自建远程桌面账号/中转服务器。客户端用 LiteDesk.exe 主动外连本服务器，即可互相远程、聊天、传文件、端口转发。账号统一在管理后台创建。');

		var s = m.section(form.NamedSection, 'main', 'litedesk', '服务配置');
		var o;

		o = s.option(form.Flag, 'enabled', '启用服务', '开机自启并在保存后自动应用。');
		o.default = o.enabled;

		o = s.option(form.Value, 'port', '监听端口', '服务器对外提供状态页/管理后台/客户端协议的 TCP 端口，默认 27800。');
		o.datatype = 'port';
		o.placeholder = '27800';

		o = s.option(form.Value, 'data', '数据文件', '账号、设备、聊天记录与管理密码的保存路径，默认 /etc/litedesk/data.json。');
		o.datatype = 'string';
		o.placeholder = '/etc/litedesk/data.json';

		o = s.option(form.Value, 'admin_pass', '管理密码（可留空）',
			'管理后台登录密码。留空则首次启动随机生成（见上方「当前管理密码」），并在数据文件同目录生成提示文件；' +
			'填固定值后重启一直沿用该密码。改完需「保存并应用」生效。');
		o.datatype = 'string';
		o.password = true;

		return m.render().then(L.bind(function (mapEl) {
			return E('div', {}, [
				this._statusCard(st),
				mapEl
			]);
		}, this));
	}
});
