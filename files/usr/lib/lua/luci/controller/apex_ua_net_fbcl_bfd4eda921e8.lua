module("luci.controller.apex_ua_net_fbcl_bfd4eda921e8", package.seeall)
local http = require "luci.http"
local json = require "luci.jsonc"
local nixio = require "nixio"
local uci = require "luci.model.uci"

function index()
 local brand=require("luci.model.apex_ua_net_fbcl_bfd4eda921e8_brand").get()
 local name=brand.name
 entry({"admin","services","apex_ua_net_fbcl_bfd4eda921e8"},template("apex_ua_net_fbcl_bfd4eda921e8/status"),name,10)
 entry({"admin","services","apex_ua_net_fbcl_bfd4eda921e8","status"},template("apex_ua_net_fbcl_bfd4eda921e8/status"),nil).leaf=true
 entry({"admin","services","apex_ua_net_fbcl_bfd4eda921e8","config"},cbi("apex_ua_net_fbcl_bfd4eda921e8/config"),"高级设置",2)
 entry({"admin","services","apex_ua_net_fbcl_bfd4eda921e8","nodes"},template("apex_ua_net_fbcl_bfd4eda921e8/status"),nil).leaf=true
 for _,action in ipairs({"state","branding","diagnostics","login","logout","start","stop","refresh","account","mode","settings","select","delay","diagnose","ipv6","sync_clock"}) do
  entry({"admin","services","apex_ua_net_fbcl_bfd4eda921e8","api",action},post("api_bridge",action)).leaf=true
 end
end

function api_bridge(action)
 http.header("Cache-Control","no-store")
 http.header("Pragma","no-cache")
 http.header("X-Content-Type-Options","nosniff")
 http.prepare_content("application/json")
 if http.getenv("REQUEST_METHOD")~="POST" then http.status(405);http.write_json({ok=false});return end
 -- Use LuCI's authenticated POST/CSRF protection over either HTTP or HTTPS.
 local input={}
 if action=="login" then
  input.email=http.formvalue("email") or "";input.password=http.formvalue("password") or ""
  if #input.email>254 or #input.password>1024 then http.status(400);http.write_json({ok=false});return end
 elseif action=="diagnostics" then
  local enabled=http.formvalue("enabled")
  if enabled~=nil then
   if enabled~="true" and enabled~="false" then http.status(400);http.write_json({ok=false});return end
   input.enabled=enabled=="true"
  end
 elseif action=="state" then input.job=tonumber(http.formvalue("job"))
 elseif action=="select" or action=="delay" or action=="diagnose" then input.id=http.formvalue("id") or ""
 elseif action=="ipv6" then
  local off=http.formvalue("off")
  if off~="true" and off~="false" then http.status(400);http.write_json({ok=false});return end
  input.off=off=="true"
 elseif action=="mode" then input.mode=http.formvalue("mode") or ""
 elseif action=="settings" then
  for _,key in ipairs({"allow_lan","transparent"}) do
   local value=http.formvalue(key)
   if value~=nil then if value~="true" and value~="false" then http.status(400);http.write_json({ok=false});return end;input[key]=value=="true" end
  end
 end
 -- luci.jsonc encodes an empty Lua table as []; the daemon expects an object.
 local payload=next(input) and json.stringify(input) or "{}"
 local sock=nixio.socket("unix","stream")
 if not sock then http.write_json({ok=false,message="客户端服务未就绪"});return end
 sock:setopt("socket","rcvtimeo",15);sock:setopt("socket","sndtimeo",10)
 if not sock:connect("/tmp/apex-ua-net-fbcl-bfd4eda921e8/control.sock") then sock:close();http.write_json({ok=false,message="客户端服务未就绪，请检查服务及磁盘 swap 设置"});return end
 -- Unix socket IPC: no password, auth token, subscription or node name in shell argv/files.
 local request="POST /"..action.." HTTP/1.0\r\nHost: localhost\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: "..#payload.."\r\n\r\n"..payload
 local offset=1
 while offset<=#request do local sent=sock:send(request:sub(offset));if not sent or sent<=0 then sock:close();http.write_json({ok=false});return end;offset=offset+sent end
 request=nil;payload=nil;input.password=nil
 local pieces={};local size=0
 while true do
  local chunk=sock:recv(8192)
  if not chunk or #chunk==0 then break end
  size=size+#chunk;if size>2097152 then sock:close();http.write_json({ok=false});return end
  pieces[#pieces+1]=chunk
 end
 sock:close()
 local response=table.concat(pieces);local body=response:match("\r\n\r\n(.*)")
 local decoded=body and json.parse(body)
 if type(decoded)~="table" then http.write_json({ok=false,message="本地服务响应异常"});return end
 -- Re-encoding Lua tables changes empty JSON arrays [] into objects {}.
 -- Forward the validated JSON unchanged so list fields retain their type.
 http.write(body)
end
