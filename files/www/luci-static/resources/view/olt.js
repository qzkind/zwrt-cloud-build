'use strict';
'require fs';
'require ui';
'require view';

return view.extend({
	_svc: '/usr/bin/olt-mgr',

	load() {
		return L.resolveDefault(fs.exec_direct(this._svc, ['list'], 'json'), {});
	},

	/* ---------- 结果渲染 ---------- */

	_showRaw(title, text) {
		var box = document.getElementById('olt-result');
		if (!box) return;
		box.appendChild(E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, title),
			E('pre', { 'style': 'white-space:pre-wrap;background:#f5f5f5;padding:8px;border-radius:4px' }, text || '(空)')
		]));
	},

	_showTable(title, header, rows) {
		var box = document.getElementById('olt-result');
		if (!box) return;
		var trs = rows.map(function (r) {
			return E('tr', {}, r.map(function (v) { return E('td', {}, [String(v)]); }));
		});
		box.appendChild(E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, title),
			E('table', { 'class': 'table' }, [
				E('tr', { 'class': 'tr table-titles' }, header.map(function (h) { return E('th', {}, [h]); }))
			].concat(trs))
		]));
	},

	_clearResult() {
		var box = document.getElementById('olt-result');
		if (box) box.innerHTML = '';
	},

	/* ---------- 操作 ---------- */

	_run(args, btn, done) {
		var self = this;
		if (btn) btn.setAttribute('disabled', 'true');
		this._clearResult();
		var busy = document.getElementById('olt-busy');
		if (busy) busy.style.display = '';
		return fs.exec_direct(this._svc, args, 'json')
			.then(function (res) {
				var r = res || {};
				if (r.ok === 0) {
					ui.addTimeLimitedNotification(null, E('p', r.error || '操作失败'), 4000, 'error');
					return;
				}
				if (done) done(r);
				else if (r.message) ui.addTimeLimitedNotification(null, E('p', r.message), 3000, 'info');
			})
			.catch(function (err) {
				ui.addTimeLimitedNotification(null, E('p', String(err)), 4000, 'error');
			})
			.finally(function () {
				if (btn) btn.removeAttribute('disabled');
				if (busy) busy.style.display = 'none';
			});
	},

	_handleTest(idx, ev) {
		var self = this;
		this._run(['test', idx], ev.currentTarget, function (r) {
			self._showRaw('连通测试结果（提示符 ' + (r.prompt || '') + '）', r.info);
		});
	},

	_handleUncfg(idx, ev) {
		var self = this;
		this._run(['uncfg', idx], ev.currentTarget, function (r) {
			var rows = (r.onus || []).map(function (o) { return [o.port, o.onu, o.sn]; });
			if (!rows.length) {
				self._showRaw('未注册 ONU 扫描', '全部 PON 口均未发现未注册 ONU');
			} else {
				self._showTable('未注册 ONU（' + rows.length + ' 个，SN 需到 OLT 上注册）', ['PON 口', 'ONU ID', '序列号 SN'], rows);
			}
		});
	},

	_handleOnus(idx, ev) {
		var self = this;
		var slot = (document.getElementById('olt-slot') || {}).value || '';
		var port = (document.getElementById('olt-port') || {}).value || '';
		if (!slot || !port) {
			ui.addTimeLimitedNotification(null, E('p', '请先填写 GPON 槽位和端口号'), 3000, 'error');
			return;
		}
		this._run(['onus', idx, slot, port], ev.currentTarget, function (r) {
			self._showRaw('ONU 状态（GPON ' + slot + '/' + port + '）', r.state || '');
			self._showRaw('ONU 光功率（收光 Rx）', r.rx || '');
		});
	},

	_handleDel(idx, ev) {
		var self = this;
		ui.showModal('删除 OLT', [
			E('p', '确定删除这台 OLT 吗？仅删除本路由器上的纳管记录，不影响 OLT 设备本身。'),
			E('div', { 'class': 'right' }, [
				E('button', { 'class': 'btn', 'click': ui.hideModal }, '取消'),
				' ',
				E('button', { 'class': 'btn cbi-button-negative important', 'click': function () {
					ui.hideModal();
					self._run(['del', idx], null, function (r) {
						ui.addTimeLimitedNotification(null, E('p', r.message || '已删除'), 3000, 'info');
						self._reload();
					});
				} }, '删除')
			])
		], 'cbi-modal');
	},

	_handleAdd(ev) {
		var g = function (id) { return (document.getElementById(id) || {}).value || ''; };
		var name = g('add-name'), vendor = g('add-vendor'), variant = g('add-variant'),
		    host = g('add-host'), port = g('add-port') || '23', user = g('add-user'),
		    pass = g('add-pass'), slots = g('add-slots'), ports = g('add-ports') || '8';
		if (!name || !host) {
			ui.addTimeLimitedNotification(null, E('p', '名称和 IP 地址必填'), 3000, 'error');
			return;
		}
		var self = this;
		this._run(['add', name, vendor, variant, host, port, user, pass, slots, ports], ev.currentTarget, function (r) {
			ui.addTimeLimitedNotification(null, E('p', r.message || '已添加'), 3000, 'info');
			self._reload();
		});
	},

	_handleCmd(idx, ev) {
		var self = this;
		var cmd = (document.getElementById('olt-cmd') || {}).value || '';
		if (!cmd) return;
		this._run(['cmd', idx, cmd], ev.currentTarget, function (r) {
			self._showRaw('命令输出', r.raw || '');
		});
	},

	_reload() {
		var self = this;
		return fs.exec_direct(this._svc, ['list'], 'json').then(function (res) {
			var el = document.getElementById('olt-list-body');
			if (el) {
				el.parentNode && el.parentNode.replaceChild(self._oltTable(res || {}), el);
			}
		});
	},

	/* ---------- 界面 ---------- */

	_oltTable(data) {
		var self = this;
		var olts = data.olts || [];
		var rows = olts.map(function (o) {
			var vendorName = { zte: '中兴', huawei: '华为' }[o.vendor] || o.vendor;
			return E('tr', {}, [
				E('td', {}, [o.name]),
				E('td', {}, [vendorName + (o.variant == 'c600' ? ' C6XX' : ' C3XX/MA5800')]),
				E('td', {}, [o.host + ':' + (o.port || '23')]),
				E('td', { 'class': 'center' }, [
					E('button', { 'class': 'btn cbi-button-action', 'click': L.bind(self._handleTest, self, o.id) }, '测试连接'),
					' ',
					E('button', { 'class': 'btn', 'click': L.bind(self._handleUncfg, self, o.id) }, '扫描未注册 ONU'),
					' ',
					E('button', { 'class': 'btn', 'click': L.bind(self._handleOnus, self, o.id) }, 'ONU 状态'),
					' ',
					E('button', { 'class': 'btn cbi-button-negative', 'click': L.bind(self._handleDel, self, o.id) }, '删除')
				])
			]);
		});
		if (!rows.length) {
			rows = [E('tr', {}, [E('td', { 'colspan': '4' }, '尚未添加 OLT，请在下方填写信息添加')])];
		}
		return E('table', { 'id': 'olt-list-body', 'class': 'table' }, [
			E('tr', { 'class': 'tr table-titles' }, [
				E('th', {}, ['名称']), E('th', {}, ['厂商 / 系列']),
				E('th', {}, ['地址']), E('th', {}, ['操作'])
			])
		].concat(rows));
	},

	render(data) {
		var self = this;
		data = data || {};
		var form = E('table', { 'class': 'table' }, [
			E('tr', {}, [
				E('td', {}, ['名称']), E('td', {}, [E('input', { 'id': 'add-name', 'type': 'text', 'class': 'cbi-input-text', 'placeholder': '如：机房中兴C320' })])
			]),
			E('tr', {}, [
				E('td', {}, ['厂商']),
				E('td', {}, [
					E('select', { 'id': 'add-vendor', 'class': 'cbi-input-select' }, [
						E('option', { 'value': 'zte' }, ['中兴 ZXAN']),
						E('option', { 'value': 'huawei' }, ['华为 VRP'])
					]),
					' 系列：',
					E('select', { 'id': 'add-variant', 'class': 'cbi-input-select' }, [
						E('option', { 'value': 'c300' }, ['C300/C320/MA5680T/MA5800']),
						E('option', { 'value': 'c600' }, ['C600/C620（中兴）'])
					])
				])
			]),
			E('tr', {}, [
				E('td', {}, ['IP 地址 / 端口']),
				E('td', {}, [
					E('input', { 'id': 'add-host', 'type': 'text', 'class': 'cbi-input-text', 'placeholder': 'OLT 管理 IP' }),
					' : ',
					E('input', { 'id': 'add-port', 'type': 'text', 'class': 'cbi-input-text', 'value': '23', 'style': 'width:5em' })
				])
			]),
			E('tr', {}, [
				E('td', {}, ['登录账号 / 密码']),
				E('td', {}, [
					E('input', { 'id': 'add-user', 'type': 'text', 'class': 'cbi-input-text', 'placeholder': 'telnet 用户名' }),
					' ',
					E('input', { 'id': 'add-pass', 'type': 'password', 'class': 'cbi-input-text', 'placeholder': '密码' })
				])
			]),
			E('tr', {}, [
				E('td', {}, ['GPON 槽位 / 每槽端口数']),
				E('td', {}, [
					E('input', { 'id': 'add-slots', 'type': 'text', 'class': 'cbi-input-text', 'placeholder': '中兴专用，如：2 3 4 5' }),
					' ',
					E('input', { 'id': 'add-ports', 'type': 'text', 'class': 'cbi-input-text', 'value': '8', 'style': 'width:5em' })
				])
			]),
			E('tr', {}, [
				E('td', {}, ['']),
				E('td', {}, [
					E('button', { 'class': 'btn cbi-button-action important', 'click': L.bind(this._handleAdd, this) }, '添加 OLT'),
					' 提示：中兴需要填槽位（show card 可查）；华为不用填（自动发现覆盖全部端口）'
				])
			])
		]);

		var onusPanel = E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, 'ONU 查询（槽位/端口）'),
			E('div', { 'class': 'cbi-value-field' }, [
				E('input', { 'id': 'olt-slot', 'type': 'text', 'class': 'cbi-input-text', 'style': 'width:5em', 'placeholder': '槽位' }),
				' / ',
				E('input', { 'id': 'olt-port', 'type': 'text', 'class': 'cbi-input-text', 'style': 'width:5em', 'placeholder': '端口' }),
				' （选中 OLT 的「ONU 状态」按钮会用到）'
			])
		]);

		var cmdPanel = E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, '原始命令'),
			E('div', { 'class': 'cbi-value-field' }, [
				E('input', { 'id': 'olt-cmd', 'type': 'text', 'class': 'cbi-input-text', 'placeholder': '多条命令用英文分号分隔，如：show card;show gpon onu state gpon-olt_1/2/1' }),
				' ',
				E('button', { 'class': 'btn', 'click': function () {
					var sel = document.getElementById('olt-cmd-sel');
					self._handleCmd(sel ? sel.value : 0, { currentTarget: null });
				} }, '执行')
			])
		]);
		var cmdSel = E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, '命令目标 OLT'),
			E('div', { 'class': 'cbi-value-field' }, [E('select', { 'id': 'olt-cmd-sel', 'class': 'cbi-input-select' })])
		]);

		var root = E('div', {}, [
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, 'OLT 设备（中兴 / 华为）'),
				E('div', { 'id': 'olt-list-wrap' }, [this._oltTable(data)]),
				E('div', { 'class': 'right', 'style': 'margin-top:8px' }, [
					E('button', { 'class': 'btn cbi-button-action', 'click': function () {
						window.open(L.url('admin', 'system', 'ttyd'), '_blank');
					} }, '打开设备终端(telnet/ssh 客户端)')
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '添加 OLT'),
				form
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, 'ONU 查询与命令'),
				onusPanel,
				cmdSel,
				cmdPanel,
				E('div', { 'id': 'olt-busy', 'style': 'display:none;color:#888' }, '正在连接 OLT，请稍候（登录+翻页关闭可能需要数秒到数十秒）…')
			]),
			E('div', { 'id': 'olt-result' })
		]);

		// 填充命令目标下拉框
		var sel = root.querySelector('#olt-cmd-sel');
		var olts = (data.olts || []);
		olts.forEach(function (o) {
			sel.appendChild(E('option', { 'value': String(o.id) }, [o.name]));
		});

		return Promise.resolve(root);
	}
});
