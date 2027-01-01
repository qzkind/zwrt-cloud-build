#!/usr/bin/ruby
# 串口固件接收器：raw tty + 分帧(魔数/序号/长度/校验) + 逐块ACK
# usage: ruby /tmp/rx.rb OUT [BAUD] [IDLE_TIMEOUT]
out_path = ARGV[0] || "/tmp/fw.bin"
newbaud = (ARGV[1] || "0").to_i
idle_to = (ARGV[2] || "120").to_i
TCGETS2 = 0x802C542A
TCSETS2 = 0x402C542B
MAGIC = "\xA5\x5A\xC3\x3C".b
MAXLEN = 32768

def cksum(s, seq)
  ((s.bytes.sum + seq * 7919) * 2654435761) & 0xffffffff
end

io = STDIN
io.binmode
$stdout.binmode
$stdout.sync = true
old = "\0" * 44
io.ioctl(TCGETS2, old)
restore = proc do
  begin
    io.ioctl(TCSETS2, old)
  rescue StandardError
  end
end

begin
  iflag, oflag, cflag, lflag = old[0, 16].unpack("V4")
  iflag &= ~(0x1 | 0x2 | 0x8 | 0x20 | 0x40 | 0x80 | 0x100 | 0x400 | 0x800 | 0x1000)
  oflag &= ~0x1
  lflag &= ~(0x1 | 0x2 | 0x8 | 0x8000 | 0x10 | 0x20 | 0x40)
  cflag &= ~(0x100 | 0x40 | 0x80000000)
  cflag |= 0x30
  cflag = (cflag & ~0x100f) | 0x1000
  cc = old[17, 19].dup
  cc.setbyte(5, 0)
  cc.setbyte(6, 1)
  b = newbaud > 0 ? newbaud : old[40, 4].unpack1("V")
  nt = [iflag, oflag, cflag, lflag].pack("V4") + old[16, 1] + cc + [b, b].pack("V2")
  io.ioctl(TCSETS2, nt)

  # 阶段1：每 0.2s 发一次 READY，最多 25 次，同时等待对端第一个字节
  buf = "".b
  got = false
  i = 0
  while i < 25 && !got
    $stdout.write("READY #{b}\n")
    r, = IO.select([io], nil, nil, 0.2)
    if r
      chunk = io.read_nonblock(65536, exception: false)
      if chunk.is_a?(String) && !chunk.empty?
        buf << chunk
        got = true
      end
    end
    i += 1
  end
  unless got
    $stdout.write("NORX\n")
    raise "no start"
  end

  f = File.open(out_path, "wb")
  total = 0
  last = Time.now
  done = false
  while !done
    progress = true
    while progress
      progress = false
      idx = buf.index(MAGIC)
      if idx.nil?
        buf = buf[-3, 3] if buf.bytesize > 3
      elsif idx > 0
        buf = buf[idx..-1]
      end
      if buf.bytesize >= 10 && buf[0, 4] == MAGIC
        seq = buf[4, 4].unpack1("N")
        len = buf[8, 2].unpack1("n")
        if len > MAXLEN
          buf = buf[1..-1]
          progress = true
        elsif buf.bytesize >= 10 + len + 4
          data = buf[10, len]
          ck = buf[10 + len, 4].unpack1("N")
          buf = buf[(10 + len + 4)..-1] || "".b
          if cksum(data, seq) == ck
            if len == 0
              done = true
              $stdout.write("ACKEN")
              break
            end
            f.write(data)
            total += len
            $stdout.write("A" + [seq].pack("N"))
            last = Time.now
            progress = true
          else
            $stdout.write("N" + [seq].pack("N"))
            last = Time.now
          end
        end
      end
    end
    break if done
    r, = IO.select([io], nil, nil, 1)
    if r
      chunk = io.read_nonblock(65536, exception: false)
      if chunk == :wait_readable
        next
      elsif chunk.nil?
        break
      else
        buf << chunk
      end
    elsif Time.now - last > idle_to
      break
    end
  end
  f.close
  $stdout.write("DONE #{total}\n")
rescue StandardError => e
  $stdout.write("ERR #{e.class}: #{e.message}\n") if e.message != "no start"
ensure
  restore.call
  $stdout.write("\nRESTORED\n")
end
