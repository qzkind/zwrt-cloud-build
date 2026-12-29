(function () {
 'use strict';
 // Line diagnosis: the same staged connection diagnosis as the apps. The router
 // runs it (runtime/line_diagnosis.go); this panel only renders fixed codes.
 var root=document.getElementById('apex-dashboard'),panel=document.getElementById('line-panel');if(!root||!panel)return;
 var el=function(id){return document.getElementById('line-'+id);};
 var running=false;
 var titles={local:'网络接入',clock:'路由器时间',resolve:'基础解析',account:'账号服务',takeover:'透明代理',node_resolve:'入口解析',node_connect:'端口连通',node_handshake:'线路握手',node_test:'访问测试',other_nodes:'其他节点',direct_tls:'直连大网站',repeat:'连测 3 次'};
 var sections=[['路由器网络',['local','clock','resolve','account','takeover']],['线路检测',['node_resolve','node_connect','node_handshake','node_test']],['对照测试',['other_nodes','direct_tls','repeat']]];
 var words={ok:'正常',warn:'注意',fail:'失败',skip:'跳过'};
 var conclusions={
  'OK':'连接正常','E-OFFLINE':'路由器未接入网络，请检查 WAN 连接','E-PORTAL':'上级网络需要登录认证，请先完成认证后再试',
  'E-DNS':'路由器 DNS 异常，请检查 WAN 的 DNS 设置','E-ACCOUNT':'无法连接账号服务，当前网络可能有限制','NEED-CONNECT':'请先开启代理，再诊断线路',
  'NO-NODE':'当前选择的是直连或不是代理节点','E-RESOLVE':'找不到线路入口：当前网络可能限制了解析','E-NOADDR':'线路入口没有可用地址，请联系客服',
  'E-PORT':'连不上线路端口：当前网络可能无法访问该线路，建议更换线路','E-HANDSHAKE':'端口已连通但握手失败：可能受到网络干扰，建议更新订阅或更换线路',
  'E-TEST':'线路已建立但无法访问测试页：建议更换线路，若都如此请联系客服','E-NODE':'当前线路不可用，建议更换线路后重试',
  'E-V6':'IPv6 线路异常，IPv4 正常：关闭 IPv6 即可使用，并请把报告发给客服','E-V4':'IPv4 线路异常，IPv6 正常：请把报告发给客服',
  'E-POISON':'线路入口被解析到了无效地址：上级网络的 DNS 被污染或劫持，请把报告发给客服','E-CLOCK':'路由器时间不准，线路握手因此失败：请先校准路由器时间（系统 → 时间同步）后重试',
  'E-SUB':'套餐已到期或流量已用尽，请续费并更新订阅后重试','E-LIMIT':'当前在线设备数已达套餐上限，请在设备管理中下线多余设备',
  'E-UPGRADE':'客户端版本过低，当前节点要求升级到最新版本','E-AUTH':'节点拒绝了当前订阅凭据：请点击「更新订阅」刷新最新节点信息',
  'E-TAKEOVER':'透明代理监听未生效（代理端口或透明转发未就绪），请重启代理后重试',
  'E-PORTONLY':'线路连通正常，但未开启「透明代理」，局域网设备需手动设置代理端口或开启透明代理'
 };
 var skips={LITERAL:'入口为固定地址，无需解析',UDP:'该线路协议不使用 TCP，由握手一步检测',BACKUP:'主入口未连通，已自动切换备用入口连接',NOSITE:'尚未绑定站点，跳过检测',OVERLAY:'该线路类型不单独检测此步',VARIES:'该线路类型不单独检测此步',CHAINED:'链式线路，经前置线路连接',PREVIOUS:'前一步未通过',CORE:'请先开启代理',UNSUPPORTED:'当前内核不支持分步检测',NONE:'没有可对照的节点',POOLED:'复用已有连接，未单独测',NOTNEEDED:'线路正常，无需对照'};
 function own(map,key){return Object.prototype.hasOwnProperty.call(map,key)?map[key]:null;}
 function word(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{0,24}$/.test(value)?value:'';}
 function ms(value){return typeof value==='number'&&Number.isFinite(value)&&value>0&&value<600000?Math.round(value):0;}
 // Why a request of the router's own failed. The same wording as the apps.
 var causes={nolink:'没有连接任何网络',oss:'配置下发服务不可达',dns:'域名解析不了',resolve:'域名解析不了',timeout:'请求发出后一直没有回应',refused:'连接被拒绝',reset:'连接被断开',eof:'连接被断开',noroute:'没有出网路由',unreachable:'网络回报地址不可达',noaddr:'没有可用的地址',denied:'被防火墙拦截',cert_expired:'证书不在有效期内（先检查路由器时间）',cert_name:'证书与域名不符',cert_untrusted:'证书不受信任',cert_invalid:'证书不受信任',tls:'加密握手失败',tls_alert:'加密握手失败'};
 function withCause(text,detail){var why=own(causes,detail);return why?text+'：'+why:text;}
 function span(detail){var n=parseInt(String(detail).replace(/[^0-9]/g,''),10)||0;return n<120?n+' 秒':n<7200?Math.floor(n/60)+' 分钟':n<172800?Math.floor(n/3600)+' 小时':Math.floor(n/86400)+' 天';}
 function subWord(code){
  if(/^stale_\d{1,2}d$/.test(code))return '已 '+code.slice(6,-1)+' 天未更新';
  return own({ok:'正常',expired:'已到期',exhausted:'流量已用尽',banned:'已封禁',nosub:'暂无套餐',unauth:'未登录'},code)||'';
 }
 var certs={CERT_EXPIRED:1,CERT_NAME:1,CERT_UNTRUSTED:1,CERT_INVALID:1};
 // io: how far a failed handshake or test request got with the node's server.
 function reason(id,status,code,early,io,detail,bogon){
  var sent=io==='sent',replied=io==='reply',cut=code==='EOF'||code==='RESET';
  if(id==='clock')return code==='SKEW'?'路由器时间与标准时间相差 '+span(detail)+'：会让加密握手和部分线路的认证失败，请校准时间':code==='NODATA'?'没有取到标准时间，无法比较':'';
  if(status==='ok'){
   if(id==='local'&&detail==='core')return '路由器在线（由内核绕过线路直接确认；路由器自己的请求没有通过，多半是线路的问题）';
   if(id==='takeover')return '透明代理与 DNS 转发监听正常';
   if(id==='node_resolve'&&bogon)return '解析到的是内网或保留地址：入口解析多半被污染或劫持';
   if(id==='node_test')return '线路可用';if(id==='resolve'&&code==='TAKEOVER')return '由本路由器的代理内核接管解析（开启代理时属正常）';
   if(id==='other_nodes')return '其他节点正常：问题只在这个节点';if(id==='direct_tls')return '直连大网站正常：路由器网络没有拦截加密连接';return '';
  }
  if(id==='repeat')return code==='STABLE'?'连测 3 次都失败：稳定故障，不是偶发':'连测 3 次有成功：时好时坏，可能是线路拥堵或间歇干扰';
  if(status==='fail'&&id==='other_nodes')return code==='FAIL_SAME'?'其他节点也都卡在同一步：多半是当前网络在拦截这类连接，不是单个节点的问题':'其他节点也不通：多半是网络或账号的问题';
  if(status==='fail'&&id==='direct_tls')return code==='INTERCEPT'?withCause('直连大网站的证书校验失败：上级网络在拦截加密连接，或路由器时间不对',detail):withCause('直连大网站也失败：上级网络可能有问题',detail);
  if(status==='skip')return own(skips,code)||'';
  if(id==='local')return code==='PORTAL'?'上级网络需要登录认证':code==='UNSURE'?'路由器自己的探测没有成功，但它可能经过了当前线路，不能据此判断断网：以下面的线路检测为准':withCause('无法访问互联网',detail);
  if(id==='resolve')return code==='HIJACK'?'解析结果异常，上级网络可能拦截了域名解析':code==='TIMEOUT'?'系统解析器没有应答':'路由器无法解析域名';
  if(id==='account')return code==='HTTP5XX'?'账号服务有应答但报错：服务端故障，稍后再试':withCause('无法连接账号服务',detail);
  if(id==='takeover')return own({PORT_ONLY:'未开启局域网透明代理，局域网设备需手动配置代理端口',PORT_DOWN:'本地代理或透明转发监听端口未就绪',DIRECT_MODE:'当前出站模式为直连，所有流量均不经过代理线路'},code)||'透明代理未正常生效';
  if(id==='node_resolve')return own({EMPTY:'入口域名存在，但没有可用地址（服务端配置问题）',NXDOMAIN:'解析器回答“没有这个域名”：入口域名已失效，或解析被篡改',TIMEOUT:'入口解析超时：解析器没有应答，当前网络可能限制了解析',SERVFAIL:'解析器返回故障（SERVFAIL）：上游解析异常',REFUSED:'解析器拒绝了这次查询（REFUSED）'},code)||'入口解析失败';
  if(id==='node_connect')return own({REFUSED:'端口拒绝连接：线路可能在维护，或端口已更换',TIMEOUT:'连接超时：当前网络到不了该线路（被屏蔽，或线路离线）',NOROUTE:'路由器没有这类地址的出网路由（没有 IPv6 的网络上常见）',UNREACHABLE:'网络回报线路地址不可达',NOADDR:'路由器没有这类地址：当前网络不提供',DENIED:'连接被路由器防火墙拦截',RESET:'连接被重置，可能受到网络干扰'},code)||'无法连接线路端口';
  if(id==='node_handshake'){
   if(code==='TIMEOUT')return sent?'握手发出后一直没有回应：数据被丢弃，常见于网络屏蔽该入口，或入口后面的服务没有响应':replied?'对端有回应，但握手进行到一半没了下文：线路拥堵或受到干扰':'握手超时';
   if(cut&&replied)return '对端有回应，但握手中途被断开：多半是网络干扰，或线路配置已变更（请更新订阅）';
   if(code==='RESET'&&sent)return '发出握手后没收到一个字节就被重置：入口拒绝了这次握手，或被网络重置';
   if(code==='EOF'&&sent)return '发出握手后对端没回一个字节就断开：入口拒绝了这次握手，或中转后面的服务不通';
   if(cut&&io==='none')return '还没发出握手数据，连接就断了';
   if(cut)return early?'连上后不到一个来回就被断开：入口拒绝，或中转后面不通':'握手中途被断开：可能受到网络干扰';
   return own({CERT_EXPIRED:'证书不在有效期内：请先检查路由器的日期和时间；时间没错就是线路证书过期了',CERT_NAME:'证书与入口域名不符：连接可能被引到了别的服务器',CERT_UNTRUSTED:'证书不受信任：上级网络在拦截加密连接，或线路证书配置有误',CERT_INVALID:'证书无效',TLS_ALERT:'服务器拒绝了加密握手：线路参数与服务端不一致（请更新订阅）',REALITY:'Reality 校验未通过：连接被引到了别的服务器，或线路参数已变更',TLS:'加密握手失败，可能受到网络干扰或线路证书异常',STATUS:'入口有应答，但返回了错误状态：入口（CDN / 转发）配置异常，或拒绝访问',EXPIRED:'节点拒绝连接：套餐已到期或流量已用尽，请续费并更新订阅',DEVICE_LIMIT:'节点拒绝连接：当前在线设备数已达套餐上限',UPGRADE:'节点拒绝连接：客户端版本过低，请升级到最新版本',DRAINING:'当前节点正在维护切换中，请稍后重试或更换节点',RATE_LIMIT:'连接过于频繁触发节点限流，请稍后再试',AUTH:'线路拒绝了认证：账号凭据已失效，请更新订阅',RESOLVE:'握手过程中的域名解析失败',REFUSED:'线路拒绝了连接',NOROUTE:'网络到不了线路地址',UNREACHABLE:'网络到不了线路地址'},code)||'线路握手失败';
  }
  if(id==='node_test'){
   if(code==='TIMEOUT')return sent?'线路已建立，请求发出后没有任何回应：出口不通，或账号凭据已失效（请更新订阅）':'线路已建立，但访问测试页超时';
   if(cut)return replied?'线路返回了部分数据后断开：线路出口不稳定':'线路接受了连接但不转发：账号凭据可能已失效（请更新订阅），或线路出口异常';
   if(own(certs,code))return '经线路访问测试页时证书校验失败：出口流量被拦截，或路由器时间不对';
   var proto=own({EXPIRED:'节点拒绝连接：套餐已到期或流量已用尽，请续费并更新订阅',DEVICE_LIMIT:'节点拒绝连接：当前在线设备数已达套餐上限',UPGRADE:'节点拒绝连接：客户端版本过低，请升级到最新版本',DRAINING:'当前节点正在维护切换中，请稍后重试或更换节点',RATE_LIMIT:'连接过于频繁触发节点限流，请稍后再试',AUTH:'线路拒绝了认证：账号凭据已失效，请更新订阅'},code);
   if(proto)return proto;
   return '线路已建立，但无法访问测试页';
  }
  return '';
 }
 function family(name,f){
  if(!f||typeof f!=='object')return null;var status=own(words,f.status)?f.status:'skip',code=word(f.code);
  var text=[name,status==='skip'?(code==='POOLED'?'复用连接，未单独测':code==='PREVIOUS'?'前一步未通过':'跳过'):words[status]];if(ms(f.ms))text.push(ms(f.ms)+'ms');
  return {name:name,status:status,code:code,early:f.early===true,io:io(f.io),text:text.join(' · ')};
 }
 function io(value){return value==='none'||value==='sent'||value==='reply'?value:'';}
 function item(className,textContent){var node=document.createElement('div');node.className=className;node.textContent=textContent;return node;}
 function row(stage){
  var status=own(words,stage.status)?stage.status:'skip',code=word(stage.code);
  // A count ("1/2", with the steps the others stopped at), a clock offset, or one fixed word. Only counts are shown as they are.
  var detail=/^(\d{1,2}\/\d{1,2}( [a-z,]{1,40})?|[+-]\d{1,9}s|[a-z_]{1,24})$/.test(stage.detail||'')?stage.detail:'',count=/^\d/.test(detail)?detail.split(' ')[0]:'';
  var line=document.createElement('div');line.className='apex-line-row '+status;
  var head=[titles[stage.id],words[status]];if(count)head.push(count);if(ms(stage.ms))head.push(ms(stage.ms)+'ms');
  line.appendChild(item('apex-line-head',head.join(' · ')));
  var why=reason(stage.id,status,code,stage.early===true,io(stage.io),detail,stage.bogon===true);if(why)line.appendChild(item('apex-line-reason',why));
  var via=stage.id==='node_resolve'?own({proxy:'解析通道：代理专用 DNS',default:'解析通道：默认 DNS',system:'解析通道：系统 DNS'},stage.via):null;
  if(via)line.appendChild(item('apex-line-reason',via));
  var families=[family('IPv4',stage.ipv4),family('IPv6',stage.ipv6)].filter(Boolean);
  if(families.length>1||(families.length&&status!=='ok')){
   var chips=document.createElement('div');chips.className='apex-line-families';
   families.forEach(function(f){chips.appendChild(item('apex-line-chip '+f.status,f.text));});line.appendChild(chips);
   families.forEach(function(f){if(f.status==='fail'&&families.length>1)line.appendChild(item('apex-line-reason fail',f.name+'：'+reason(stage.id,'fail',f.code,f.early,f.io,'',false)));});
  }
  return line;
 }
 function buildSummary(d,conclusion,stages){
  var tokens=[],head=conclusion;
  if(conclusion==='OK'&&ms(d.delay))head='OK('+ms(d.delay)+'ms)';
  else{
   var failed=null;['node_resolve','node_connect','node_handshake','node_test'].forEach(function(id){if(!failed&&stages[id]&&stages[id].status==='fail')failed=stages[id];});
   if(failed){var p=[],fc=word(failed.code),fi=io(failed.io);if(fc)p.push(fc);if(fi)p.push(fi);if(failed.early===true)p.push('early');if(failed.bogon===true)p.push('bogon');if(p.length)head=conclusion+'('+p.join('/')+')';}
   else if((conclusion==='E-TAKEOVER'||conclusion==='E-PORTONLY')&&stages.takeover&&word(stages.takeover.code))head=conclusion+'('+word(stages.takeover.code)+')';
  }
  tokens.push(head);
  var leg=own({tcp:'tcp',udp:'udp'},d.leg);if(leg)tokens.push('leg:'+leg);
  var u=own({ipv4:'v4',ipv6:'v6'},d.uses),pr=word(d.prefer);if(u)tokens.push(pr?u+'('+pr+')':u);
  if(/^[0-9a-f]{6}$/.test(d.entry||''))tokens.push('entry:'+d.entry);
  var mode=word(d.mode);if(mode)tokens.push(mode);
  var sub=word(d.sub);if(sub&&subWord(sub))tokens.push('sub:'+sub);
  var ot=stages.other_nodes;if(ot&&(ot.status==='ok'||ot.status==='fail')&&/^\d{1,2}\/\d{1,2}/.test(ot.detail||''))tokens.push('others:'+ot.detail.split(' ')[0]+(word(ot.code)==='FAIL_SAME'?'(same)':''));
  var dt=stages.direct_tls;if(dt&&(dt.status==='ok'||dt.status==='fail'))tokens.push('tls:'+(dt.status==='ok'?'OK':(word(dt.code)||'FAIL')));
  var rp=stages.repeat;if(rp&&(rp.status==='warn'||rp.status==='fail')&&/^\d{1,2}\/\d{1,2}/.test(rp.detail||''))tokens.push('3try:'+rp.detail.split(' ')[0]);
  return tokens.join(' · ');
 }
 function render(d){
  var holder=el('result');holder.replaceChildren();holder.hidden=false;
  var conclusion=own(conclusions,d.conclusion)?d.conclusion:'E-NODE';
  var stages={};(Array.isArray(d.stages)?d.stages:[]).forEach(function(s){if(s&&own(titles,s.id))stages[s.id]=s;});
  var verdict=item('apex-line-verdict '+(conclusion==='OK'?'ok':'fail'),conclusions[conclusion]);holder.appendChild(verdict);
  var facts=['代码 '+conclusion];if(ms(d.delay))facts.push('延迟 '+ms(d.delay)+' ms');
  var leg=own({tcp:'TCP',udp:'UDP'},d.leg);if(leg)facts.push('通道 '+leg);
  var uses=own({ipv4:'IPv4',ipv6:'IPv6'},d.uses);if(uses)facts.push('当前线路走 '+uses);
  var ipv6=own({on:'自动（已开启）',off:'自动（未开启）','off-manual':'已手动关闭'},d.ipv6);if(ipv6)facts.push('IPv6 '+ipv6);
  var sub=subWord(word(d.sub));if(sub)facts.push('套餐 '+sub);
  if(/^[0-9a-f]{6}$/.test(d.entry||''))facts.push('入口标签 '+d.entry);
  holder.appendChild(item('apex-footnote',facts.join(' · ')));
  holder.appendChild(item('apex-footnote apex-line-summary',buildSummary(d,conclusion,stages)));
  sections.forEach(function(section){
   var shown=section[1].filter(function(id){return stages[id]&&stages[id].code!=='NOTNEEDED';});if(!shown.length)return;
   holder.appendChild(item('apex-line-section',section[0]));shown.forEach(function(id){holder.appendChild(row(stages[id]));});
  });
  el('ipv6-off').hidden=conclusion!=='E-V6';el('ipv6-auto').hidden=d.ipv6!=='off-manual';
  el('report').textContent=typeof d.report==='string'?d.report:'';el('report').hidden=!el('report').textContent;el('copy').disabled=!el('report').textContent;
 }
 function status(message){el('status').textContent=message;}
 function raw(action,data){
  var body=new URLSearchParams();body.set('token',root.dataset.token||'');Object.keys(data||{}).forEach(function(key){body.set(key,String(data[key]));});
  return fetch(root.dataset.api+'/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString()})
   .then(function(response){return response.json();})
   .then(function(data){if(!data||!data.ok)throw new Error((data&&data.message)||'诊断未完成，请稍后重试。');return data;});
 }
 async function call(action,data){
  var result=await raw(action,data),started=Date.now();
  while(result.pending){if(Date.now()-started>160000)throw new Error('诊断等待超时，请稍后重试。');await new Promise(function(resolve){setTimeout(resolve,700);});result=await raw('state',{job:result.job});}
  return result;
 }
 function setRunning(value){running=value;['run','ipv6-off','ipv6-auto','copy'].forEach(function(id){el(id).disabled=value||(id==='copy'&&!el('report').textContent);});}
 async function diagnose(){
  if(running)return;
  var target=typeof window.ApexLineTarget==='function'?window.ApexLineTarget():null;
  if(!target){status('请先开启代理，并在“节点选择”中选好分组。');return;}
  setRunning(true);status('正在诊断，最长约 1 分钟…');
  try{var result=await call('diagnose',{id:target.id});if(!result.diagnosis)throw new Error('诊断未完成，请稍后重试。');render(result.diagnosis);status('诊断完成。');}
  catch(error){status(error.message||'诊断未完成，请稍后重试。');}
  finally{setRunning(false);}
 }
 async function ipv6(off){
  setRunning(true);status(off?'正在关闭 IPv6 并重新加载订阅…':'正在恢复 IPv6 自动检测并重新加载订阅…');
  try{await call('ipv6',{off:off});}catch(error){setRunning(false);status(error.message||'设置未完成，请稍后重试。');return;}
  setRunning(false);await diagnose();
 }
 el('run').onclick=diagnose;el('ipv6-off').onclick=function(){ipv6(true);};el('ipv6-auto').onclick=function(){ipv6(false);};
 el('copy').onclick=function(){
  var text=el('report').textContent;if(!text)return;
  var clipboard=window.navigator&&window.navigator.clipboard;
  if(clipboard&&window.isSecureContext)clipboard.writeText(text).then(function(){status('报告已复制，可发给客服。');},function(){status('请手动选择下方报告文字复制。');});
  else status('当前页面不支持自动复制，请手动选择下方报告文字复制。');
 };
 window.addEventListener('pagehide',function(){el('result').replaceChildren();el('result').hidden=true;el('report').textContent='';el('report').hidden=true;});
})();
