(function () {
 'use strict';
 var root=document.getElementById('apex-dashboard'),panel=document.getElementById('diagnostic-panel');if(!root||!panel)return;
 var loading=false,discarded=false,manual=panel.dataset.manual==='true',available=manual;
 var el=function(id){return document.getElementById('diagnostic-'+id);};
 function status(message){el('status').textContent=message;}
 function numeric(value){return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER?value:null;}
 function stamp(value,milliseconds){
  var n=numeric(value);if(n===null||n===0)return '时间未知';
  var date=new Date(n*(milliseconds?1:1000));if(!Number.isFinite(date.getTime()))return '时间未知';
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().replace('T',' ').replace('Z','');
 }
 var stages={internal:'内部检查',diagnostics:'临时诊断',memory_policy:'内存安全检查',login:'登录',start:'开启代理',refresh:'更新订阅',account:'刷新账户',oss_request:'获取远程配置',oss_verify:'校验远程配置签名',oss_config:'解析远程配置',login_api:'请求登录接口',account_api:'请求账户接口',metadata_request:'获取订阅信息',metadata_parse:'解析订阅信息',subscription_url:'校验订阅下载地址',subscription_download:'下载加密订阅',apxs_verify:'校验并解密订阅',router_config:'生成内存配置',core_load:'加载代理内核',firewall:'设置透明代理规则',nodes:'读取节点分组',core_start:'启动代理内核',controller_listener:'内核控制接口',proxy_listener:'代理监听接口',dns_listener:'DNS 监听接口',state:'读取运行状态',core:'代理内核',core_controller:'内核控制接口',core_mixed:'HTTP / SOCKS 代理监听',core_redir:'重定向代理监听',core_tproxy:'透明代理监听',core_dns:'内核 DNS 监听',core_provider:'内核节点提供器',core_error:'内核运行错误',action_result:'操作结果'};
 var phases={dns:'DNS 解析',tcp:'TCP 连接',tls:'TLS 握手',udp:'UDP 监听',request_budget:'请求超时预算',connection:'连接就绪',request_sent:'请求发送',response_first_byte:'HTTP 首响应字节',body_read:'读取响应正文',response:'HTTP 响应',selection:'选择接口地址'};
 stages.core_parse='解析代理内核配置';stages.core_apply='应用代理内核配置';stages.core_geodata='下载地理规则库';stages.core_geodata_verify='校验地理规则库';stages.core_geodata_init='初始化地理规则';stages.core_cleanup='清理代理内核';
 Object.assign(phases,{general:'基本配置',proxies:'节点与分组配置',listeners:'自定义监听配置',rule_providers:'规则提供器配置',sub_rules:'子规则配置',rules:'路由规则配置',hosts:'Hosts 配置',tun:'TUN 配置',tuic:'TUIC 服务配置',sniffer:'嗅探配置',route:'控制接口配置',executor:'应用内核模块',geosite:'GeoSite 域名规则库',geoip:'GeoIP IP 规则库',mmdb:'MMDB IP 规则库',asn:'ASN 规则库',stop:'停止并清理'});
 var codes={
  unclassified:'发生未分类错误',dns_failure:'DNS 解析失败',dns_timeout:'DNS 解析超时',tcp_timeout:'TCP 连接超时',tcp_refused:'连接被拒绝',tcp_unreachable:'目标网络不可达',connection_reset:'连接被重置',network_failure:'网络请求失败',timeout:'操作超时',response_timeout:'等待 HTTP 响应超时',cancelled:'操作已取消',permission_denied:'权限不足',address_in_use:'监听端口已被占用',out_of_memory:'内存不足',
  tls_unknown_ca:'服务器证书的根证书不受信任',tls_hostname_mismatch:'服务器证书与域名不匹配',tls_certificate_expired:'服务器证书已过期或尚未生效',tls_certificate_invalid:'服务器证书无效',tls_handshake:'TLS 握手失败',tls_client_auth_rejected:'服务器拒绝客户端证书',http_1_1:'协商协议 HTTP/1.1（TLS 握手成功）',http_2:'协商协议 HTTP/2（TLS 握手成功）',http_status:'服务器返回异常 HTTP 状态',response_read:'读取服务器响应失败',response_size:'服务器响应超过大小限制',
  invalid_endpoint:'请求地址配置无效',invalid_identity:'客户端证书配置无效',invalid_packaged_key:'安装包内加密密钥无效',random_source:'安全随机数生成失败',no_oss_source:'没有可用的远程配置地址',oss_size:'远程配置超过大小限制',oss_encoding:'远程配置编码无效',oss_signature_required:'远程配置缺少签名',oss_signature_rejected:'远程配置签名校验失败',oss_config_invalid:'远程配置内容无效',login_required:'需要先登录账户',login_rejected:'登录接口拒绝请求',metadata_rejected:'订阅信息格式无效',subscription_mapping_invalid:'订阅地址映射无效',
  apxs_v2_required:'订阅不是要求的 APXS v2 加密格式',apxs_c1_required:'订阅不是要求的 APXS c1 加密格式',apxs_key_id_rejected:'订阅的加密密钥标识不匹配',apxs_signature_rejected:'订阅签名校验失败',apxs_authentication_rejected:'订阅解密认证失败',subscription_text_invalid:'订阅文本格式无效',yaml_rejected:'订阅配置语法无效',external_provider_unsupported:'订阅包含不支持的外部节点提供器',no_proxies:'订阅没有可用节点',controller_secret_required:'内核控制接口缺少认证密钥',router_port_invalid:'路由器监听端口配置无效',router_config_rejected:'路由器代理配置不兼容',
  core_load_failed:'代理内核加载失败',firewall_failed:'透明代理规则配置失败',nodes_failed:'读取节点分组失败',memory_policy_unavailable:'无法确认内存安全状态',disk_swap_blocked:'检测到磁盘 swap，已阻止敏感数据写入磁盘',zram_writeback_blocked:'检测到 zram 磁盘回写，已阻止敏感数据写入磁盘',zram_policy_unavailable:'无法确认 zram 的安全设置',core_error:'代理内核运行异常',listener_failed:'监听接口启动失败',controller_unavailable:'无法连接代理内核控制接口',controller_rejected:'代理内核控制接口拒绝请求',nodes_empty:'内核没有返回可展示的节点分组',nodes_invalid:'内核返回的节点信息格式无效',core_initializing:'代理内核正在初始化',core_ready:'代理内核初始化完成',provider_failed:'内核节点提供器初始化失败'
 };
 Object.assign(codes,{core_parse_failed:'该内核配置子阶段解析失败',core_apply_failed:'该内核配置子阶段应用失败',core_cleanup_failed:'停止并清理内核失败',geodata_failed:'地理规则库下载失败',geodata_missing:'本地缺少地理规则库，开始下载',geodata_invalid:'地理规则库校验失败，准备重新下载',geodata_downloaded:'地理规则库下载完成',deprecated_fingerprint:'旧 global-client-fingerprint 配置已被内核忽略，请改用节点 client-fingerprint；该提示本身不阻止启动'});
 Object.assign(codes,{core_warning_unclassified:'未分类内核警告',core_error_unclassified:'未分类内核错误',sniffer_initialization_failed:'嗅探模块初始化失败',provider_bundle_failed:'提供器本地资源读取失败',provider_refresh_failed:'提供器远程更新失败',provider_refresh_forced:'提供器更新间隔过长，开始刷新',dns_connection_cleanup_failed:'DNS 连接清理失败',dns_ecs_invalid:'DNS ECS 配置无效',asn_database_unsupported:'ASN 规则库格式不受支持',rule_provider_type_mismatch:'规则提供器类型与匹配用途不一致，部分规则可能被忽略',provider_rule_invalid:'提供器规则格式无效',hosts_config_failed:'Hosts 配置加载失败',deprecated_dns_geosite:'旧 fallback-filter.geosite 设置将被弃用，建议改用 nameserver-policy；该提示本身不阻止启动',deprecated_sniff:'旧嗅探设置仍按兼容方式处理，建议使用 Sniff；该提示本身不阻止启动',geodata_rule_empty:'地理规则属性未匹配到规则',geodata_loader_fallback:'地理规则快速读取失败，开始尝试兼容读取方式',client_fingerprint_invalid:'客户端 TLS 指纹配置无效',metadata_cooldown_selected:'已从未冷却的接口地址中随机选择',metadata_cooldown_fallback:'所有接口地址正在冷却，已选择最早到期的地址继续请求',metadata_cooldown_started:'本次接口地址已进入短期冷却，下次开启优先选择其他地址'});
 function own(map,key){return Object.prototype.hasOwnProperty.call(map,key)?map[key]:null;}
 function counts(value){
  var items=[];['proxy_count','group_count','node_count','job_id'].forEach(function(key){var n=numeric(value[key]);if(n!==null&&Number.isInteger(n)){items.push(({proxy_count:'代理数量',group_count:'分组数量',node_count:'节点数量',job_id:'任务编号'})[key]+' '+n);}});
  if(typeof value.current_running==='boolean')items.push('当前代理'+(value.current_running?'运行中':'已停止'));
  return items;
 }
 function boundedNumber(value,maximum){var n=numeric(value);return n!==null&&Number.isInteger(n)&&n<=maximum?n:null;}
 function networkDetails(event){
  var items=[],families={ipv4:'IPv4',ipv6:'IPv6',unknown:'未知'},origins={caller_deadline:'调用方整体截止时间',client_total:'单次请求总预算',tls_handshake:'TLS 握手预算',response_header:'HTTP 响应头预算',unknown:'尚无法确定'};
  var request=boundedNumber(event.request_id,1000000000),attempt=boundedNumber(event.attempt_id,1000000);
  if(request!==null&&request>0)items.push('请求编号 '+request);if(attempt!==null&&attempt>0)items.push('连接尝试 '+attempt);
  var cooldown=boundedNumber(event.cooldown_ms,120000);if(cooldown!==null)items.push('地址冷却剩余 '+cooldown+' ms');
  var family=own(families,event.address_family),origin=own(origins,event.timeout_origin);if(family)items.push('连接地址族 '+family);if(origin)items.push('超时来源 '+origin);
  [['dns_ipv4_count','DNS IPv4 数量',1024],['dns_ipv6_count','DNS IPv6 数量',1024],['verified_chains','已验证证书链数量',64],['body_bytes','已读取正文 bytes',16777322]].forEach(function(spec){var n=boundedNumber(event[spec[0]],spec[2]);if(n!==null)items.push(spec[1]+' '+n);});
  [['total_budget_ms','请求总预算'],['tls_budget_ms','TLS 握手预算'],['header_budget_ms','HTTP 响应头预算'],['remaining_ms','有效截止剩余'],['idle_ms','连接空闲时间']].forEach(function(spec){var n=boundedNumber(event[spec[0]],150000);if(n!==null)items.push(spec[1]+' '+n+' ms'+(n===0&&spec[0].endsWith('_budget_ms')?'（未设置独立预算）':''));});
  [['dns_coalesced','DNS 复用查询'],['connection_reused','复用已有连接'],['connection_idle','取用空闲连接'],['tls_resumed','TLS 会话恢复']].forEach(function(spec){if(typeof event[spec[0]]==='boolean')items.push(spec[1]+' '+(event[spec[0]]?'是':'否'));});
  if(typeof event.tls_verified==='boolean')items.push(event.tls_verified?'服务器证书链验证通过':'未取得服务器证书链验证证据');
  var version=own({769:'TLS 1.0',770:'TLS 1.1',771:'TLS 1.2',772:'TLS 1.3'},event.tls_version),protocol=own({http_1_1:'HTTP/1.1',http_2:'HTTP/2',unknown:'未知'},event.http_protocol);
  if(version)items.push(version);if(protocol)items.push('HTTP 协议 '+protocol);var cipher=boundedNumber(event.tls_cipher,65535);if(cipher!==null)items.push('TLS cipher 编号 '+cipher);
  var basis=own({request_begin:'请求开始',phase_begin:'本阶段开始',connection:'连接就绪',request_sent:'请求发送完成',first_byte:'首响应字节',body_begin:'正文读取开始'},event.timing_basis);if(basis)items.push('阶段计时起点 '+basis);
  return items;
 }
 function eventLine(event){
  var stage=own(stages,event.stage)||'未分类阶段',phase=own(phases,event.phase),result=event.result;
  if(event.stage==='core_parse'&&event.phase==='dns')phase='DNS 配置';
  if(event.stage==='core_geodata_init'&&event.phase==='geoip')phase='GEOIP 规则（DAT / MMDB）';
  var level=['INFO','WARN','ERROR'].indexOf(event.level)>=0?event.level:result==='failed'?'ERROR':'INFO';
  var detail=event.code==='none'?(result==='begin'?'开始':result==='ok'?'成功':result==='failed'?'失败':'状态未知'):(own(codes,event.code)||'发生未分类错误');
  if(event.stage==='core_error'){
   stage=level==='WARN'?'内核警告':'内核错误';
   if(event.code==='core_error'||event.code==='unclassified')detail=level==='WARN'?'未分类内核警告':'未分类内核错误';
  }
  if(result==='ok'&&event.code==='none'&&event.phase==='request_sent')detail=(event.stage==='login_api'?'登录请求已发送':'请求已发送')+'（已写入连接，尚未确认服务器处理）';
  if(result==='ok'&&event.code==='none'&&event.phase==='response_first_byte')detail='已收到 HTTP 首响应字节';
  if(result==='failed'&&event.code==='response_timeout'&&event.phase==='request_sent')detail='等待 HTTP 首响应字节超时（请求已发送）';
  if(result==='failed'&&event.code==='response_timeout'&&event.phase==='response_first_byte')detail='等待完整 HTTP 响应超时（已收到首响应字节）';
  if(event.phase==='body_read'&&result==='failed'&&event.code==='response_timeout')detail='读取响应正文超时（HTTP 响应头已收到）';
  if(event.stage==='core_geodata'&&result==='failed'&&event.code==='timeout')detail='下载地理规则库超时';
  if(event.stage==='core_geodata_init'&&result==='failed'&&event.code==='timeout')detail='地理规则初始化超时';
  if(event.stage==='core_geodata_init'&&result==='failed'&&event.code==='geodata_failed')detail='地理规则初始化失败';
  var pieces=[detail];if(phase)pieces.unshift(phase);
  var sequence=numeric(event.sequence),slot=numeric(event.endpoint_slot),http=numeric(event.http_status),elapsed=numeric(event.elapsed_ms);
  if(sequence!==null&&Number.isInteger(sequence))pieces.push('记录 #'+sequence);
  if(slot!==null&&slot>=1&&slot<=1024&&Number.isInteger(slot))pieces.push('地址编号 '+slot);
  if(http!==null&&http>=100&&http<=599&&Number.isInteger(http))pieces.push('HTTP '+http);
  var independent=boundedNumber(event.phase_elapsed_ms,150000),request=boundedNumber(event.request_id,1000000000);
  if(independent!==null)pieces.push('本阶段 '+independent+' ms');
  if(elapsed!==null)pieces.push((request!==null&&request>0?'请求累计 ':'耗时 ')+elapsed+' ms');
  pieces.push.apply(pieces,networkDetails(event));
  pieces.push.apply(pieces,counts(event));
  return '['+stamp(event.time,true)+'] ['+level+'] ['+stage+'] '+pieces.join('；');
 }
 function environmentLines(env){
  var items=[],architecture=own({amd64:'x86_64',arm64:'arm64 / aarch64',arm:'arm / armv7'},env.architecture);
  if(architecture)items.push('设备架构：'+architecture);
  ['os_version','client_version'].forEach(function(key){if(typeof env[key]==='string'&&/^\d+(?:\.\d+)*(?:[-+]\d+)?$/.test(env[key])&&env[key].length<=32)items.push((key==='os_version'?'系统版本：':'客户端版本：')+env[key]);});
  if(typeof env.package_revision==='string'&&/^r[1-9][0-9]{0,8}$/.test(env.package_revision))items.push('安装包修订：'+env.package_revision);
  var cpu=numeric(env.cpu_cores),memory=numeric(env.available_memory_kb);if(cpu!==null)items.push('CPU 核心数：'+cpu);if(memory!==null)items.push('可用内存：'+memory+' KiB');
  if(numeric(env.system_time)!==null)items.push('设备时间：'+stamp(env.system_time));
  var policy=own({ok:'检查通过',none:'检查通过',disk_swap_blocked:codes.disk_swap_blocked,zram_writeback_blocked:codes.zram_writeback_blocked,zram_policy_unavailable:codes.zram_policy_unavailable,memory_policy_unavailable:codes.memory_policy_unavailable},env.memory_policy),swap=own({none:'无 swap',disk:'磁盘 swap',zram:'zram',unknown:'状态未知'},env.swap_kind);
  if(policy)items.push('内存安全策略：'+policy);if(swap)items.push('内存交换：'+swap);
  ['ca_bundle_available','fw4_available','nft_available','ip_tool_available'].forEach(function(key){if(typeof env[key]==='boolean')items.push(({ca_bundle_available:'公共根证书包',fw4_available:'fw4 工具',nft_available:'nft 工具',ip_tool_available:'ip 工具'})[key]+'：'+(env[key]?'可用':'未检测到'));});
  return items;
 }
 function report(data){
  var offset=-new Date().getTimezoneOffset(),hours=Math.floor(Math.abs(offset)/60),minutes=Math.abs(offset)%60;
  var zone='UTC'+(offset>=0?'+':'-')+String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0');
  var lines=['OpenWrt 临时诊断日志（已脱敏）','诊断状态：'+(data.enabled?'已开启':'已关闭'),'自动关闭时间：'+stamp(data.expires_at),'日志时间：浏览器本地时间（'+zone+'）','日志仅在路由器内存保留 15 分钟；不包含订阅正文、节点地址、密码或 Token。'];
  var schema=boundedNumber(data.schema_version,3);if(schema!==null&&schema>=2)lines.push('诊断格式版本：'+schema,'计时说明：本阶段为独立耗时，请求累计从该请求开始计时；连接尝试编号用于区分 IPv4 / IPv6 并发连接。','服务器证书链验证通过仅代表 TLS 校验，不代表服务器已处理登录或订阅请求。');
  if(schema===3)lines.push('内核计时：解析、应用、地理库下载和校验的耗时分别对应各自子阶段；启动失败后的初始化记录可能来自清理操作。');
  var maximum=boundedNumber(data.max_events,512);if(maximum!==null&&maximum>0)lines.push('内存诊断记录上限：'+maximum+' 条');
  var env=data.environment||{};
  lines.push.apply(lines,environmentLines(env));var summary=counts(data);if(summary.length)lines.push('当前状态：'+summary.join('；'));
  lines.push('因容量限制丢弃的记录：'+(numeric(data.dropped)||0),'','诊断记录：');
  (Array.isArray(data.events)?data.events:[]).forEach(function(event){
   if(event&&typeof event==='object')lines.push(eventLine(event));
  });
  return lines.join('\n')+'\n';
 }
 function render(data){
  el('enable').disabled=!!data.enabled;el('disable').disabled=!data.enabled;
  el('download').disabled=!data.enabled;el('output').hidden=!data.enabled||!panel.open;
  el('output').textContent=data.enabled&&panel.open?report(data):'';
  if(!manual&&!data.enabled)setAvailable(false);
  status(data.enabled?'诊断已开启，截止 '+new Date(data.expires_at*1000).toLocaleTimeString()+'。请重新点击“开启代理”，报错后下载日志。':'诊断已关闭并清空。开启后重新点击“开启代理”，再下载日志用于排查。');
 }
 function setAvailable(value){
  available=manual||value===true;panel.hidden=!available;
  el('enable').hidden=!manual;el('disable').hidden=!manual;
  if(!available){panel.open=false;el('output').textContent='';el('output').hidden=true;el('download').disabled=true;}
 }
 setAvailable(false);
 window.addEventListener('apex-diagnostics-policy',function(event){setAvailable(event.detail===true);});
 async function request(enabled){
  var body=new URLSearchParams();body.set('token',root.dataset.token||'');if(enabled!==undefined)body.set('enabled',String(enabled));
  var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},16000);
  try{
   var response=await fetch(root.dataset.api+'/diagnostics',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString(),signal:controller.signal});
   var result;
   try{result=await response.json();}catch(error){throw new Error('无法读取诊断，请刷新页面或重新登录路由器后台。');}
   if(!result||!result.ok||!result.diagnostics)throw new Error('诊断接口不可用，请确认已安装包含诊断功能的新版客户端。');
   return result.diagnostics;
  }finally{clearTimeout(timer);}
 }
 async function update(enabled){
  if(loading||!available)return;loading=true;
  try{var next=await request(enabled);if(!discarded&&available)render(next);}
  catch(error){if(!discarded){status(error.name==='AbortError'?'诊断读取超时，请稍后刷新。':error.message);if(!manual)setAvailable(false);}}
  finally{loading=false;}
 }
 el('enable').onclick=function(){update(true);};el('disable').onclick=function(){update(false);};el('refresh').onclick=function(){update();};
 el('download').onclick=async function(){
  // Fetch again so expiration or a remotely cleared ring cannot export an old snapshot.
  if(loading||!available)return;loading=true;
  try{
   var data=await request();if(discarded||!available)return;render(data);if(!data.enabled)return;
   var url=URL.createObjectURL(new Blob([report(data)],{type:'text/plain;charset=utf-8'}));
   var link=document.createElement('a');link.href=url;link.download='openwrt-diagnostics-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt';
   document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);
  }catch(error){if(!discarded)status('下载诊断失败，请刷新日志后重试。');}finally{loading=false;}
 };
 panel.addEventListener('toggle',function(){if(panel.open)update();else{el('output').textContent='';el('output').hidden=true;}});
 setInterval(function(){if(panel.open&&!document.hidden)update();},3000);
 window.addEventListener('pagehide',function(){discarded=true;el('output').textContent='';el('output').hidden=true;});
 window.addEventListener('pageshow',function(){discarded=false;if(panel.open)update();});
})();
