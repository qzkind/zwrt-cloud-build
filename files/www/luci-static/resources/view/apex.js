'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

var G = '#4CAF50', O = '#F57C00', R = '#F44336', GR = '#9e9e9e';

return view.extend({
	_svc: '/etc/init.d/apex',
	_st: null,

	load() {
		return Promise.all([
			uci.load('apex'),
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
			.catch(function (err) { self._notify(String(err), true); })
			.finally(function () { btn.removeAttribute('disabled'); });
	},

	_refreshAccount() {
		var self = this;
		return fs.exec_direct(this._svc, ['account'], 'json').then(function (st) {
			st = st || {};
			var el = document.getElementById('apex-account');
			if (!el) return;
			if (st.state == 'logged_in') {
				el.innerHTML = self._badge('已登录', G);
			} else if (st.state == 'stopped') {
				el.innerHTML = self._badge('服务未运行', GR);
			} else {
				el.innerHTML = self._badge('未登录', O);
			}
		});
	},

	_doLogin(ev) {
		var self = this;
		var btn = ev.currentTarget;
		btn.setAttribute('disabled', 'true');
		return ui.changes.apply().then(function () {
			return fs.exec_direct(self._svc, ['login'], 'json');
		}).then(function (res) {
			var r = res || {};
			self._notify(r.error || r.message || '已提交登录', r.ok === false);
			return self._refreshAccount();
		}).catch(function (err) { self._notify(String(err), true); })
		.finally(function () { btn.removeAttribute('disabled'); });
	},

	_doLogout(ev) {
		var self = this;
		var btn = ev.currentTarget;
		btn.setAttribute('disabled', 'true');
		return fs.exec_direct(self._svc, ['logout'], 'json').then(function (res) {
			var r = res || {};
			self._notify(r.error || r.message || '已提交退出', r.ok === false);
			return self._refreshAccount();
		}).catch(function (err) { self._notify(String(err), true); })
		.finally(function () { btn.removeAttribute('disabled'); });
	},

	_loginCard() {
		var self = this;
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '账号登录'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '登录状态'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'apex-account' }, self._badge('未登录', GR))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '账号操作'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._doLogin, this) }, '登录'),
					' ',
					E('button', { 'class': 'cbi-button', 'click': L.bind(this._doLogout, this) }, '退出登录')
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '说明'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('p', { 'class': 'cbi-section-descr' }, '账号认证模式：先在上方「接入方式」选择「账号认证」，填写飞鸟邮箱与密码，再点「登录」。登录成功后状态变为「已登录」。')
				])
			])
		]);
	},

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
			var run = document.getElementById('apex-running');
			var pid = document.getElementById('apex-pid');
			var mode = document.getElementById('apex-mode');
			var api = document.getElementById('apex-api');
			var nodes = document.getElementById('apex-nodes');
			if (run) {
				run.textContent = st.running ? '运行中' : '已停止';
				run.style.color = st.running ? G : R;
			}
			if (pid) pid.textContent = st.pid || '-';
			if (mode) mode.innerHTML = self._badge(
				(st.mode == 'openwrt') ? '账号认证' : '订阅模式',
				(st.mode == 'openwrt') ? '#3f51b5' : '#009688');
			if (api) api.innerHTML = st.api_ok
				? self._badge('API 可用', G)
				: self._badge('API 不可用', st.running ? O : GR);
			if (nodes) nodes.innerHTML = self._badge(
				(st.proxy_count || 0) + ' 个节点',
				(st.proxy_count > 0) ? G : GR);
		});
	},

	_statusCard(st) {
		st = st || {};
		var self = this;
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '服务状态'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '运行状态'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'apex-running', 'style': 'font-weight:bold;color:' + (st.running ? G : R) },
						st.running ? '运行中' : '已停止')
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '进程 PID'),
				E('div', { 'class': 'cbi-value-field' }, [ E('span', { 'id': 'apex-pid' }, st.pid || '-') ])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '工作模式'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'apex-mode' }, self._badge(
						(st.mode == 'openwrt') ? '账号认证' : '订阅模式',
						(st.mode == 'openwrt') ? '#3f51b5' : '#009688'))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '控制器 API'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'apex-api' }, self._badge(
						st.api_ok ? 'API 可用' : 'API 不可用',
						st.api_ok ? G : (st.running ? O : GR)))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '节点数量'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('span', { 'id': 'apex-nodes' }, self._badge(
						(st.proxy_count || 0) + ' 个节点',
						(st.proxy_count > 0) ? G : GR))
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '服务控制'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('button', { 'class': 'cbi-button cbi-button-action important', 'click': L.bind(this._applyAction, this, 'restart') }, '重启'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'start') }, '启动'),
					' ',
					E('button', { 'class': 'cbi-button cbi-button-action', 'click': L.bind(this._applyAction, this, 'stop') }, '停止'),
					' ',
					E('button', { 'class': 'cbi-button', 'click': L.bind(this._applyAction, this, 'gen_config') }, '仅生成配置')
				])
			])
		]);
	},

	render(data) {
		var st = data[1] || {};
		this._st = st;
		var m = new form.Map('apex', '飞鸟加速',
			'飞鸟（apex）代理客户端，基于 Mihomo Meta 定制。支持两种接入方式：订阅链接（推荐，粘贴飞鸟订阅地址即可）或账号认证（飞鸟邮箱/密码登录）。混合端口 7890 供局域网设备使用。');

		var s, o;

		// 账号 / 订阅
		s = m.section(form.NamedSection, 'apex', 'apex', '接入方式',
			'订阅模式：填写订阅链接（或订阅 token）后保存，自动生成标准 Mihomo 配置并启动。账号认证模式：填写飞鸟账号邮箱与密码。');
		o = s.option(form.Flag, 'enabled', '启用飞鸟', '开机自启并在保存后自动应用。');
		o.default = o.enabled;
		o = s.option(form.ListValue, 'mode', '接入方式');
		o.value('subscribe', '订阅链接（推荐）');
		o.value('openwrt', '账号认证（飞鸟账号）');
		o.default = 'subscribe';
		o = s.option(form.Value, 'subscribe_url', '订阅链接', '粘贴飞鸟订阅地址（http/https 或 clash 订阅）。保存后自动生成节点。');
		o.datatype = 'string';
		o.placeholder = 'https://feiniao.example.com/sub?token=xxxx';
		o = s.option(form.Value, 'email', '飞鸟邮箱', '账号认证模式使用。');
		o.datatype = 'string';
		o.placeholder = 'you@example.com';
		o = s.option(form.Value, 'password', '飞鸟密码', '账号认证模式使用。已加密存储，留空保持原密码。');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('apex', section_id, 'password', value);
		};
		o = s.option(form.Value, 'access_token', '订阅 Token', '可选：飞鸟订阅 token，等价于订阅链接（二者填其一即可）。已加密存储。');
		o.datatype = 'string';
		o.password = true;
		o.cfgvalue = function () { return ''; };
		o.write = function (section_id, value) {
			if (value) uci.set('apex', section_id, 'access_token', value);
		};

		// 代理与监听
		s = m.section(form.NamedSection, 'apex', 'apex', '代理与监听',
			'混合端口（HTTP/SOCKS 共用）供局域网设备填写为代理端口；控制器 API 端口供 Web 面板 / API 工具连接。');
		o = s.option(form.Value, 'mixed_port', '混合端口', 'HTTP 与 SOCKS5 共用的代理端口。');
		o.datatype = 'port';
		o.placeholder = '7890';
		o = s.option(form.Value, 'ext_ctl', '控制器监听', 'Mihomo 外部控制器地址（RESTful API）。');
		o.datatype = 'string';
		o.placeholder = '0.0.0.0:9090';
		o = s.option(form.Value, 'secret', '控制器密钥', '访问控制器 API 所需的密钥，留空则不启用鉴权。');
		o.datatype = 'string';
		o.placeholder = '留空 = 无鉴权';
		o = s.option(form.Flag, 'allow_lan', '允许局域网连接', '允许局域网设备通过混合端口连接飞鸟。');
		o.default = o.enabled;
		o = s.option(form.ListValue, 'log_level', '日志级别');
		o.value('info', 'info');
		o.value('warning', 'warning');
		o.value('error', 'error');
		o.value('debug', 'debug');
		o.value('silent', 'silent');
		o.default = 'info';

	return m.render().then(L.bind(function (mapEl) {
		var el = E('div', {}, [
			this._statusCard(st),
			this._loginCard(),
			mapEl
		]);
		setTimeout(L.bind(function () { this._refreshAccount(); }, this), 300);
		return el;
	}, this));
	}
});
