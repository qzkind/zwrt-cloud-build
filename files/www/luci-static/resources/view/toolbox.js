'use strict';
'require view';

return view.extend({
	render: function() {
		return E('div', {
			'class': 'toolbox-embed',
			'style': 'margin:-12px -16px 0 -16px;'
		}, [
			E('iframe', {
				'src': '/toolbox/?embed=1',
				'frameborder': '0',
				'style': 'display:block;width:100%;height:calc(100vh - 96px);min-height:640px;border:0;background:#fff'
			})
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
