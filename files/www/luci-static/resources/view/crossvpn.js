'use strict';
'require form';
'require fs';
'require ui';
'require uci';
'require view';

return view.extend({
	_svc: '/etc/init.d/crossvpn',
	_labels: { feather: '飞鸟', clash: 'OpenClash', v2ray: 'V2RayA' },

	load() {
		return Promise.all([
			uci.load('crossvpn'),
			L.resolveDefault(fs.exec_direct(this._svc, ['status'], 'json'), {})
		]);
	},

	_select(name) {
		var self = this;
		return uci.set('crossvpn', 'main', 'selected', name)
			.then(function () { return uci.save(); })
			.then(function () { return fs.exec_direct(self._svc, ['apply'], 'json'); })
			.then(function (res) {
				var r = res || {};
				var msg = r.error || ((name === 'none') ? '已关闭所有跨网VPN，恢复直连' : ('已切换到 ' + self._labels[name] + '，其余已停止'));
				ui.addTimeLimitedNotification(null, E('p', msg), 2500, r.error ? 'error' : 'info');
				setTimeout(function () { self._refresh(); }, 700);
			})
			.catch(function (err) {
				ui.addTimeLimitedNotification(null, E('p', String(err)), 3000, 'error');
			});
	},

	_refresh() {
		var self = this;
		return fs.exec_direct(this._svc, ['status'], 'json').then(function (st) {
			st = st || {};
			var names = ['feather', 'clash', 'v2ray'];
			names.forEach(function (k) {
				var el = document.getElementById('cv-' + k);
				if (el) {
					var s = st[k] || {};
					el.textContent = s.running ? '运行中' : '已停止';
					el.style.color = s.running ? '#22a06b' : '';
				}
				var card = document.getElementById('cv-card-' + k);
				if (card) card.classList.toggle('cv-active', st.selected === k);
			});
			var off = document.getElementById('cv-card-none');
			if (off) off.classList.toggle('cv-active', st.selected === 'none');
			var cur = document.getElementById('cv-current');
			if (cur) cur.textContent = (st.selected === 'none' || !st.selected) ? '关闭（直连）' : (self._labels[st.selected] || st.selected);
		});
	},

	_card(id, name, desc, entry, selected, running) {
		return E('div', {
			'class': 'cv-card' + (selected === id ? ' cv-active' : ''),
			'id': 'cv-card-' + id,
			'click': L.bind(this._select, this, id)
		}, [
			E('div', { 'class': 'cv-card-head' }, [
				E('span', { 'class': 'cv-name' }, name),
				E('span', { 'class': 'cv-status', 'id': 'cv-' + id }, running ? '运行中' : '已停止')
			]),
			E('div', { 'class': 'cv-desc' }, desc),
			entry ? E('div', { 'class': 'cv-entry' }, entry) : ''
		]);
	},

	render(data) {
		var st = data[1] || {};
		var sel = st.selected || 'none';
		var self = this;

		var css = E('style', {}, [
			'.cv-card{border:1px solid #cbd5e1;border-radius:8px;padding:12px 16px;margin:10px 0;cursor:pointer;transition:border-color .15s,box-shadow .15s}',
			'.cv-card:hover{border-color:#94a3b8}',
			'.cv-card.cv-active{border-color:#2563eb;box-shadow:0 0 0 2px rgba(37,99,235,.18)}',
			'.cv-card.cv-off{border-style:dashed}',
			'.cv-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px}',
			'.cv-name{font-weight:600}',
			'.cv-status{font-size:.9em}',
			'.cv-desc{margin-top:4px;font-size:.85em;opacity:.8}',
			'.cv-entry{margin-top:4px;font-size:.8em;opacity:.6}'
		].join(''));

		var body = E('div', {}, [
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '跨网VPN 选择器'),
				E('div', { 'class': 'cbi-section-descr' }, '飞鸟 / OpenClash / V2RayA 三选一，互斥启动（避免透明代理规则互相覆盖导致断网）。点击卡片即切换；账号、订阅、节点等详细配置请到各自页面。'),
				self._card('feather', '飞鸟', '极速版加速，自带 Mihomo 内核，账号登录后生效。', '详细配置：服务 › 飞鸟', sel, (st.feather || {}).running),
				self._card('clash', 'OpenClash', 'Clash 客户端，内核 mihomo 运行时下载。', '详细配置：服务 › OpenClash', sel, (st.clash || {}).running),
				self._card('v2ray', 'V2RayA', 'V2Ray / Xray 的 Web 管理面板，内核 xray-core 随固件。', '详细配置：服务 › v2rayA', sel, (st.v2ray || {}).running),
				E('div', {
					'class': 'cv-card cv-off' + (sel === 'none' ? ' cv-active' : ''),
					'id': 'cv-card-none',
					'click': L.bind(this._select, this, 'none')
				}, [
					E('div', { 'class': 'cv-card-head' }, [
						E('span', { 'class': 'cv-name' }, '关闭（直连）'),
						E('span', { 'class': 'cv-status', 'style': 'color:inherit' }, '不启用任何跨网VPN')
					])
				]),
				E('div', { 'class': 'cbi-value' }, [
					E('label', { 'class': 'cbi-value-title' }, '当前选中'),
					E('div', { 'class': 'cbi-value-field' }, E('span', { 'id': 'cv-current' }, (sel === 'none') ? '关闭（直连）' : (self._labels[sel] || sel)))
				])
			])
		]);

		setTimeout(function () { self._refresh(); }, 60);

		return E('div', {}, [css, body]);
	}
});
