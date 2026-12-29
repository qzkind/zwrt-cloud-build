(function () {
 'use strict';
 var root=document.getElementById('apex-dashboard');if(!root)return;
 var state=null,busy=false,activeGroup='',noticeTimer=null,pollError='',clockPrompted=false;
 var el=function(id){return document.getElementById(id);};
 var text=function(id,value){el(id).textContent=value;};
 function list(value){return Array.isArray(value)?value:[];}
 function notice(message){clearTimeout(noticeTimer);text('notice',message);el('notice').hidden=!message;}
 function bytes(value){value=Number(value)||0;return (value/1073741824).toFixed(2)+' GB';}
 function date(value){return value ? new Date(value*1000).toLocaleDateString() : '不限期';}
 function rawRequest(action,data){
  var body=new URLSearchParams();body.set('token',root.dataset.token||'');
  Object.keys(data||{}).forEach(function(key){body.set(key,String(data[key]));});
  var controller=new AbortController();var timer=setTimeout(function(){controller.abort();},155000);
  return fetch(root.dataset.api+'/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString(),signal:controller.signal})
   .then(async function(response){
    try{return await response.json();}catch(error){
     if(response.status===401||response.redirected)throw new Error('路由器后台登录已失效，请重新登录后台后再试。');
     if(response.status===403)throw new Error('路由器后台拒绝请求，请刷新页面重新获取登录和安全校验信息。');
     throw new Error('路由器接口响应异常（HTTP '+(response.status||200)+'），请检查 LuCI 服务。');
    }
   }).then(function(data){if(!data||!data.ok)throw new Error((data&&data.message)||'操作未完成，请稍后重试。');return data;})
   .catch(function(error){if(error.name==='TypeError')throw new Error('无法连接路由器后台，请检查网络及后台服务。');throw error;})
   .finally(function(){clearTimeout(timer);body.delete('password');});
 }
 function setBusy(value){busy=value;root.setAttribute('aria-busy',String(value));root.querySelectorAll('button,input').forEach(function(input){if(input.id!=='theme-toggle'&&input.id.indexOf('diagnostic-')!==0)input.disabled=value;});if(!value&&state)render(state);}
 async function request(action,data){
  var result=await rawRequest(action,data);var started=Date.now();
  while(result.pending){if(Date.now()-started>160000)throw new Error('操作等待超时，请查看当前状态后再试。');await new Promise(function(resolve){setTimeout(resolve,700);});result=await rawRequest('state',{job:result.job});}
  return result.state;
 }
 async function action(name,data){
  if(busy)return;setBusy(true);notice('正在处理，请稍候…');
  try{var result=await request(name,data);state=result;render(result);notice('');}
  catch(error){notice(error.name==='AbortError'?'操作等待超时，请查看当前状态后再试。':error.message);}
  finally{setBusy(false);el('password').value='';try{render(await request('state'));}catch(error){/* Preserve the displayed error without logging response data. */}}
 }
 function render(next){
  if(next)applyBrand(next.brand_color);
  if(next)window.dispatchEvent(new CustomEvent('apex-diagnostics-policy',{detail:next.diagnostic_logging_enabled===true}));
  if(!next)return;state=next;text('app-name',next.name||'Apex');el('login-panel').hidden=!!next.logged_in;el('console').hidden=!next.logged_in;
  var skew=Number(next.clock_skew_seconds)||0;
  if(!clockPrompted&&Math.abs(skew)>=120){
   clockPrompted=true;
   var mins=Math.max(1,Math.round(Math.abs(skew)/60));
   setTimeout(function(){
    if(window.confirm('系统时间异常提醒：检测到当前路由器系统时间与标准时间不一致（'+(skew>0?'慢了':'快了')+'约 '+mins+' 分钟）。\n\n虽然客户端已在后台自动补偿时间以保障登录与订阅正常使用，但系统时间不准仍可能导致节点 TLS 证书校验失败或异常。\n\n点击「确定」立即为您自动校正路由器系统时间，点击「取消」稍后手动校正。')){
     action('sync_clock');
    }
   },150);
  }
  text('connection-badge',next.running?'已连接':'已停止');el('connection-badge').classList.toggle('running',!!next.running);
  text('connection-title',next.running?'代理运行中':'准备连接');el('power').classList.toggle('running',!!next.running);el('power').setAttribute('aria-label',next.running?'停止代理':'开启代理');
  text('connection-action',next.running?'停止代理':'开启代理');el('connection-action').className='apex-button '+(next.running?'danger':'primary');
  el('allow-lan').checked=!!next.allow_lan;el('allow-lan').disabled=busy||!!next.running;el('transparent').checked=!!next.transparent;text('mixed-port',next.mixed_port||'35230');
  el('mode-tabs').querySelectorAll('button').forEach(function(button){button.classList.toggle('active',button.dataset.mode===next.mode);button.disabled=busy||!next.running;});
  var account=next.account||{};text('account-email',account.email||'已登录');text('account-expiry',date(account.expires));text('account-plan',account.plan||'—');
  text('account-remaining',account.total?bytes(Math.max(0,account.total-account.used)):'—');text('traffic-used','已用 '+bytes(account.used));text('traffic-total','总量 '+bytes(account.total));el('traffic-progress').value=account.total?Math.min(100,account.used/account.total*100):0;
  text('account-freshness',next.account_fresh?'账户信息已更新':'账户信息暂未更新，可点击右上角刷新。');text('updated',next.updated?new Date(next.updated*1000).toLocaleString():'尚未更新');
  text('architecture',next.architecture||'—');text('client-version',next.version||'—');text('core-version',next.core_version||'—');
  el('subscription-refresh').disabled=busy||!next.running;el('website').disabled=busy||!next.website;el('measure').disabled=busy||!next.running;
  var groups=list(next.groups);if(!groups.some(function(g){return g.id===activeGroup;}))activeGroup=groups.length?groups[0].id:'';
  var group=groups.find(function(g){return g.id===activeGroup;});var holder=el('groups');holder.replaceChildren();
  groups.forEach(function(g){var button=document.createElement('button');button.textContent=g.name;button.classList.toggle('active',g.id===activeGroup);button.disabled=busy;button.onclick=function(){activeGroup=g.id;render(state);};holder.appendChild(button);});
  var nodes=el('nodes');nodes.replaceChildren();
  var selected=group&&list(group.nodes).find(function(node){return node.selected;});text('current-node',next.running?(selected?selected.name:'按当前分流规则连接'):'开启代理后加载节点');
  text('group-hint',group?(group.selectable?'选择节点后立即生效。':'此分组由内核自动测速或故障转移；固定线路请切换至手动节点分组。'):'');
  if(!group){var empty=document.createElement('div');empty.className='apex-empty';empty.textContent=next.running?'订阅没有可展示的节点分组。':'开启代理后显示节点。';nodes.appendChild(empty);return;}
  list(group.nodes).forEach(function(node){var button=document.createElement('button');button.className='apex-node'+(node.selected?' selected':'');button.disabled=busy||!group.selectable;button.setAttribute('aria-pressed',String(!!node.selected));
   var label=document.createElement('span');label.className='apex-node-name';label.textContent=node.name;var delay=document.createElement('span');delay.className='apex-node-delay';delay.textContent=node.delay?node.delay+' ms':'—';button.append(label,delay);button.onclick=function(){action('select',{id:node.id});};nodes.appendChild(button);
  });
 }
 // The node the line diagnosis (line_diagnosis.js) tests: the selected node of
 // the group on screen, or its first node.
 window.ApexLineTarget=function(){if(!state||!state.running)return null;var group=list(state.groups).find(function(g){return g.id===activeGroup;});var nodes=group?list(group.nodes):[];var node=nodes.find(function(n){return n.selected;})||nodes[0];return node?{id:node.id}:null;};
 el('login-form').onsubmit=function(event){event.preventDefault();var data={email:el('email').value.trim(),password:el('password').value};el('password').value='';action('login',data);data.password='';};
 function connection(){if(state)action(state.running?'stop':'start');}el('power').onclick=connection;el('connection-action').onclick=connection;
 el('subscription-refresh').onclick=function(){action('refresh');};el('account-refresh').onclick=function(){action('account');};el('logout').onclick=function(){el('email').value='';action('logout');};
 el('mode-tabs').querySelectorAll('button').forEach(function(button){button.onclick=function(){action('mode',{mode:button.dataset.mode});};});
 el('allow-lan').onchange=function(){action('settings',{allow_lan:el('allow-lan').checked});};el('transparent').onchange=function(){action('settings',{transparent:el('transparent').checked});};
 el('website').onclick=function(){if(state&&state.website){try{var url=new URL(state.website);if(url.protocol==='https:'&&!url.username&&!url.password)window.open(url.href,'_blank','noopener,noreferrer');}catch(error){notice('官网地址不可用。');}}};
 function applyBrand(color){window.ApexBrandTheme.apply(root,color,root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches);}
 el('theme-toggle').onclick=function(){var current=root.dataset.theme|| (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');root.dataset.theme=current==='dark'?'light':'dark';if(state)applyBrand(state.brand_color);};
 matchMedia('(prefers-color-scheme:dark)').addEventListener('change',function(){if(state)applyBrand(state.brand_color);});
 el('measure').onclick=async function(){
  if(busy||!state)return;var group=list(state.groups).find(function(g){return g.id===activeGroup;});if(!group)return;
  var pending=list(group.nodes).slice(0,32);setBusy(true);
  for(var i=0;i<pending.length;i++){notice('测速 '+(i+1)+' / '+pending.length);try{state=await request('delay',{id:pending[i].id});render(state);}catch(error){/* A node timeout is not evidence of a subscription failure. */}}
  setBusy(false);notice('本轮测速完成（最多 32 个节点）。');
 };
 function poll(){if(busy||document.hidden)return;request('state').then(function(next){render(next);if(pollError&&el('notice').textContent===pollError)notice('');pollError='';}).catch(function(error){pollError=error.name==='AbortError'?'读取客户端状态超时，请检查路由器服务后重试。':error.message||'客户端服务暂不可用，请检查服务及网络。';notice(pollError);});}
 window.addEventListener('pagehide',function(){state=null;el('password').value='';el('nodes').replaceChildren();el('groups').replaceChildren();});
 window.addEventListener('pageshow',function(event){if(event.persisted)poll();});
 var brandRefreshing=false;
 async function refreshBrand(){if(brandRefreshing||document.hidden)return;brandRefreshing=true;try{var result=await rawRequest('branding');if(state)state.brand_color=result.brand_color;applyBrand(result.brand_color);window.dispatchEvent(new CustomEvent('apex-diagnostics-policy',{detail:result.diagnostic_logging_enabled===true}));}catch(error){/* Keep the last verified color on network failure. */}finally{brandRefreshing=false;}}
 poll();refreshBrand();setInterval(poll,5000);setInterval(refreshBrand,300000);
})();
