local M = {}
function M.get()
 local raw=require("nixio.fs").readfile("/usr/share/apex-ua-net-fbcl-bfd4eda921e8/brand.json")
 local brand=raw and require("luci.jsonc").parse(raw)
 if type(brand)~="table" then brand={} end
 local name=brand.name
 if type(name)~="string" or name=="" then
  name=require("luci.model.uci").cursor():get("apex_ua_net_fbcl_bfd4eda921e8","config","app_name") or "Apex"
 end
 local logo=brand.logo
 if type(logo)~="string" or not logo:match("^/luci%-static/apex%-ua%-net%-fbcl%-bfd4eda921e8/brand%-logo%.[a-z]+$") then logo="" end
 local revision=brand.logo_revision
 if logo~="" and type(revision)=="string" and #revision==64 and revision:match("^%x+$") then
  logo=logo.."?v="..revision
 end
 local color=brand.color
 if type(color)~="string" or not color:match("^%x%x%x%x%x%x$") then color="default" end
 return {name=name,logo=logo,color=color,diagnostics=brand.diagnostics==true}
end
return M
