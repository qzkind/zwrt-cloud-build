'use strict';
'require form';
'require fs';
'require ui';
'require view';

return view.extend({
	_svc: '/etc/init.d/diag',

	load() {
		return L.resolveDefault(fs.exec_direct(this._svc, ['conn_stats'], 'json'), {});
	},

	_fmtConn(st) {
		st = st || {};
		var pct = st.percent != null ? st.percent : 0;
		return '总连接数：' + st.total + ' / 上限 ' + st.max + '（使用 ' + pct + '%）\n' +
			'协议分布：TCP ' + st.tcp + ' · UDP ' + st.udp + ' · ICMP ' + st.icmp + ' · 其他 ' + st.other + '\n' +
			'状态分布：ESTABLISHED ' + st.established + ' · SYN ' + st.syn + ' · TIME_WAIT ' + st.time_wait +
			' · FIN_WAIT ' + st.fin_wait + ' · CLOSE_WAIT ' + st.close_wait;
	},

	_run(cmd, args, targetId, fmt) {
		var btn = document.getElementById('btn-' + targetId);
		if (btn) btn.setAttribute('disabled', 'true');
		var el = document.getElementById(targetId);
		if (el) el.textContent = '测试中…';
		var a = [cmd].concat(args || []);
		return fs.exec_direct(this._svc, a, 'json')
			.then(function (r) {
				if (el) el.textContent = fmt ? fmt(r || {}) : JSON.stringify(r || {}, null, 2);
			})
			.catch(function (err) {
				if (el) el.textContent = '执行失败：' + String(err);
			})
			.finally(function () {
				if (btn) btn.removeAttribute('disabled');
			});
	},

	_refreshConn() {
		var self = this;
		return fs.exec_direct(this._svc, ['conn_stats'], 'json').then(function (st) {
			var el = document.getElementById('conn-result');
			if (el) el.textContent = self._fmtConn(st);
		});
	},

	_fmtWan(r) {
		return 'WAN 接口：' + (r.device || '-') + '\n' +
			'本机 WAN IPv4：' + (r.wan_ip || '无') + '（' + (r.is_public ? '公网地址' : '私网地址') + '）\n' +
			'公网看到的 IP：' + (r.public_ip || '未知') + '\n' +
			'运营商大内网(NAT444)：' + (r.nat444 ? '是' : '否') + '\n' +
			'IPv6：' + (r.ipv6 || '无全局 IPv6') + '（' + (r.has_ipv6 ? '已启用' : '未启用') + '）';
	},

	_fmtMtu(r) {
		return '目标：' + r.target + '\n最大不分片 MTU：' + (r.mtu || '未测出') + '（' + (r.note || '') + '）';
	},

	_fmtDns(r) {
		return 'NXDOMAIN 探针：' + r.nxdomain_probe + ' → ' + (r.hijack ? '被劫持，返回 ' + r.hijack_ip : '正常(无解析)') + '\n' +
			'已知域名：' + r.known_domain + ' → ' + (r.known_ip || '解析失败') + '（' + (r.poisoned ? '疑似污染' : '正常') + '）';
	},

	_fmtNat(r) {
		return '接口：' + (r.device || '-') + '\nSTUN：' + (r.stun || '-') + '\n映射地址：' + (r.mapped || '未知') +
			(r.raw ? '\n' + r.raw : '');
	},

	_section(title, body) {
		return E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, title),
			E('div', { 'class': 'cbi-section-node' }, body)
		]);
	},

	_row(label, id, btnLabel, action, fmt, args) {
		return E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, label),
			E('div', { 'class': 'cbi-value-field' }, [
				E('button', {
					'class': 'cbi-button cbi-button-action',
					'id': 'btn-' + id,
					'click': L.bind(this._run, this, action, args || [], id, fmt)
				}, btnLabel),
				' ',
				E('pre', { 'id': id, 'style': 'white-space:pre-wrap;margin:6px 0 0;font-family:monospace;font-size:12px;color:var(--cbi-text-color, inherit);' }, '尚未测试')
			])
		]);
	},

	render(data) {
		var self = this;
		var conn = data || {};

		var connCard = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '连接数测试'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '实时连接数'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('pre', { 'id': 'conn-result', 'style': 'white-space:pre-wrap;margin:0;font-family:monospace;font-size:12px' },
						this._fmtConn(conn)),
					E('div', { 'style': 'margin-top:6px' }, [
						E('button', {
							'class': 'cbi-button cbi-button-action',
							'click': L.bind(this._refreshConn, this)
						}, '刷新连接数')
					])
				])
			]),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title' }, '连接数压力测试'),
				E('div', { 'class': 'cbi-value-field' }, [
					E('div', { 'style': 'margin-bottom:6px' },
						'并发连接数：',
						E('input', { 'id': 'stress-count', 'type': 'number', 'value': '200', 'min': '10', 'max': '2000', 'style': 'width:6em' }),
						'（并发建立 TCP 连接，观察 conntrack 峰值，用于探测运营商连接数上限）'),
					E('button', {
						'class': 'cbi-button cbi-button-action important',
						'id': 'btn-stress',
						'click': function (ev) {
							var c = document.getElementById('stress-count');
							var n = c ? parseInt(c.value, 10) || 200 : 200;
							return self._run('conn_stress', [String(n)], 'stress-result', function (r) {
								return '请求并发：' + r.requested + '\n起始连接数：' + r.start +
									'\n峰值连接数：' + r.peak + ' / 上限 ' + r.max +
									'\n峰值增量：+' + r.increase +
									(r.peak >= r.max ? '\n⚠ 达到连接数上限，可能触发运营商限制' : '');
							});
						}
					}, '开始压测'),
					E('pre', { 'id': 'stress-result', 'style': 'white-space:pre-wrap;margin-top:6px;font-family:monospace;font-size:12px' }, '尚未测试')
				])
			])
		]);

		var ispCard = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, '运营商限制测试'),
			this._row('公网 IP / 大内网检测', 'wan-result', '检测公网 IP', 'wan_check', this._fmtWan),
			this._row('NAT 映射探测 (STUN)', 'nat-result', '探测 NAT', 'nat_probe', this._fmtNat),
			this._row('DNS 劫持 / 污染检测', 'dns-result', '检测 DNS', 'dns_check', this._fmtDns),
			this._row('链路 MTU 检测', 'mtu-result', '检测 MTU', 'mtu_check', this._fmtMtu)
		]);

		return E('div', {}, [connCard, ispCard]);
	}
});
