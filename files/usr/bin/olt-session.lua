#!/usr/bin/lua
-- olt-session.lua <host> <port> <vendor> <user> <pass> <cmdfile> <outprefix>
-- telnet 会话引擎(nixio socket): 登录 OLT, 关闭翻页, 逐条执行 cmdfile 命令
-- 产物: <outprefix>      = 全程记录(含登录, 供排障)
--       <outprefix>.N    = 第 N 条命令的响应内容
-- 退出码: 0 成功; 1 失败(错误信息写 stderr)
local nixio = require 'nixio'

local host, port, vendor, user, pass, cmdfile, outpfx = unpack(arg)
port = tonumber(port)
if not (host and port and vendor) then
	io.stderr:write('usage: olt-session.lua host port vendor user pass cmdfile outprefix\n')
	os.exit(2)
end

local eol = '\r\n'

local function die(msg)
	io.stderr:write(msg .. '\n')
	os.exit(1)
end

local sock = nixio.socket('inet', 'stream')
sock:setblocking(false)
sock:connect(host, port)

local connected = false
for _ = 1, 20 do
	local r = nixio.poll({ { fd = sock, events = nixio.poll_flags('out') } }, 1000)
	if r and r > 0 then connected = true break end
end
if not connected then die('CONNECT_FAIL:' .. host) end

local buffer = ''
local tr = io.open(outpfx, 'w')
if not tr then die('OUTFILE_FAIL') end

local function pump(ms)
	local r = nixio.poll({ { fd = sock, events = nixio.poll_flags('in') } }, ms or 400)
	if r and r > 0 then
		local data = sock:read(8192)
		if data and #data > 0 then
			buffer = buffer .. data
			tr:write(data)
			tr:flush()
		end
	end
end

local function send(line)
	sock:write(line .. eol)
end

local function last_line()
	local ll = ''
	buffer:gsub('[^\r\n]+', function(l)
		l = l:gsub('%s+$', '')
		if #l > 0 then ll = l end
	end)
	return ll
end

local function more_check()
	if buffer:find('%-%-More%-%-') then
		sock:write(' ')
		buffer = buffer:gsub('%-%-More%-%-', '')
	end
end

local function wait_pred(pred, timeout_s)
	local deadline = os.time() + (timeout_s or 10)
	while os.time() <= deadline do
		more_check()
		if pred() then return true end
		pump(400)
		more_check()
		if pred() then return true end
	end
	return pred()
end

-- 等待本次命令之后新收到的数据末尾出现提示符(以 # 或 > 结尾)
local function wait_cmd_done(mark, timeout_s)
	return wait_pred(function()
		if #buffer <= mark then return false end
		local seg = buffer:sub(mark + 1)
		return seg:match('[#>]%s*$') ~= nil
	end, timeout_s or 25)
end

-- ---------- 登录 ----------
if vendor == 'huawei' then
	local ok = wait_pred(function() return buffer:match('User [Nn]ame') ~= nil end, 15)
	if not ok then die('LOGIN_TIMEOUT') end
	send(user)
	ok = wait_pred(function() return buffer:match('assword') ~= nil end, 10)
	if not ok then die('NO_PASSWORD_PROMPT') end
	send(pass)
	for _ = 1, 10 do pump(300) end
	if not last_line():match('[#>]$') then die('LOGIN_FAIL') end
	local m = #buffer
	send('screen-length 0 temporary')
	if not wait_cmd_done(m, 10) then die('CMD_TIMEOUT:screen-length') end
	m = #buffer
	send('enable')
	if not wait_cmd_done(m, 8) then die('CMD_TIMEOUT:enable') end
	m = #buffer
	send('config')
	if not wait_cmd_done(m, 8) then die('CMD_TIMEOUT:config') end
else
	local have_login = wait_pred(function()
		return buffer:match('sername') ~= nil or buffer:match('ogin') ~= nil
	end, 8)
	if not have_login then
		-- 部分 ZXAN 固件直接落在特权模式(无登录)
		if not last_line():match('[#>]$') then die('LOGIN_TIMEOUT') end
	else
		send(user)
		local ok = wait_pred(function() return buffer:match('assword') ~= nil end, 10)
		if not ok then die('NO_PASSWORD_PROMPT') end
		send(pass)
		for _ = 1, 10 do pump(300) end
		if not last_line():match('[#>]$') then die('LOGIN_FAIL') end
	end
	local m = #buffer
	send('terminal length 0')
	if not wait_cmd_done(m, 10) then die('CMD_TIMEOUT:terminal length') end
end

-- ---------- 执行命令 ----------
local f = io.open(cmdfile, 'r')
if not f then die('CMDFILE_FAIL') end
local idx = 0
for cmd in f:lines() do
	if cmd:match('%S') then
		idx = idx + 1
		local mark = #buffer
		send(cmd)
		if not wait_cmd_done(mark, 25) then die('CMD_TIMEOUT:' .. cmd) end
		local of = io.open(outpfx .. '.' .. idx, 'w')
		if of then
			of:write(buffer:sub(mark + 1))
			of:close()
		end
	end
end
f:close()
tr:close()
os.exit(0)
