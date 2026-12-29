require 'cairo'

-- ===== Налаштування =====
local EXTRA  = 1.0                 -- додатковий масштаб (1.0 = за розміром вікна)
local FONT   = 'Ubuntu'
local ACCENT = {0.53, 0.81, 0.29}  -- зелений Mint
local WARN   = {0.98, 0.70, 0.20}
local CRIT   = {0.95, 0.33, 0.31}
local UPLOAD = {0.36, 0.68, 0.95}  -- вивантаження; жовтий лишається для попереджень
local TEXT   = {0.93, 0.94, 0.95}
local DIM    = {0.62, 0.65, 0.69}
local BG     = {0.07, 0.08, 0.10, 0.72}  -- останнє число: непрозорість панелі
local W, PAD = 340, 22              -- ширина макета і поля

-- Сітка: розміри шрифту й відступи однакові в усіх блоках
local F_HEAD, F_BODY, F_SMALL = 22, 12, 11
local ROW     = 20                  -- між рядками
local GAP     = 32                  -- від останнього рядка до наступного заголовка
local CONTENT = 26                  -- від заголовка до першого рядка

local cr
local down_hist, up_hist = {}, {}

local function read(path)
    local f = io.open(path, 'r')
    if not f then return nil end
    local s = f:read('*l')
    f:close()
    return s
end

local function parse(s) return conky_parse(s) end
-- У деяких локалях Conky пише '1,6': кому замінюємо на крапку
local function num(s)
    return tonumber((parse(s):gsub(',', '.'):gsub('[^%d%.%-]', ''))) or 0
end
local function color(c, a) cairo_set_source_rgba(cr, c[1], c[2], c[3], a or 1) end
local function level(v, warn, crit)
    if v >= crit then return CRIT elseif v >= warn then return WARN end
    return ACCENT
end

local function text(x, y, s, size, c, align, bold)
    cairo_select_font_face(cr, FONT, CAIRO_FONT_SLANT_NORMAL,
        bold and CAIRO_FONT_WEIGHT_BOLD or CAIRO_FONT_WEIGHT_NORMAL)
    cairo_set_font_size(cr, size)
    local e = cairo_text_extents_t:create()
    cairo_text_extents(cr, s, e)
    if align then
        x = x - (align == 'center' and e.width / 2 + e.x_bearing or e.x_advance)
    end
    color(c or TEXT)
    cairo_move_to(cr, x, y)
    cairo_show_text(cr, s)
    cairo_new_path(cr)
    return x
end

-- Стрілки малюються лініями, щоб не залежати від шрифту
local function arrow(x, y, dir, c)
    color(c)
    cairo_set_line_width(cr, 2)
    cairo_set_line_cap(cr, CAIRO_LINE_CAP_ROUND)
    local tip = y - 5 + dir * 5
    cairo_move_to(cr, x, y - 5 - dir * 5); cairo_line_to(cr, x, tip)
    cairo_move_to(cr, x - 4, tip - dir * 4); cairo_line_to(cr, x, tip)
    cairo_line_to(cr, x + 4, tip - dir * 4)
    cairo_stroke(cr)
end

local function ring(x, y, r, pct, value, label, c)
    local a0, a1 = math.rad(135), math.rad(405)
    cairo_set_line_width(cr, 7)
    cairo_set_line_cap(cr, CAIRO_LINE_CAP_ROUND)
    color(TEXT, 0.12)
    cairo_arc(cr, x, y, r, a0, a1)
    cairo_stroke(cr)
    pct = math.max(0, math.min(100, pct))
    if pct > 0 then
        color(c or ACCENT)
        cairo_arc(cr, x, y, r, a0, a0 + (a1 - a0) * pct / 100)
        cairo_stroke(cr)
    end
    text(x, y + 5, value, 14, TEXT, 'center', true)
    text(x, y + r + 9, label, F_SMALL, DIM, 'center')
end

local function bar(x, y, w, pct, c)
    x, w = x + 2.5, w - 5  -- заокруглені кінці не виходять за поля
    cairo_set_line_width(cr, 5)
    cairo_set_line_cap(cr, CAIRO_LINE_CAP_ROUND)
    color(TEXT, 0.12)
    cairo_move_to(cr, x, y); cairo_line_to(cr, x + w, y); cairo_stroke(cr)
    if pct > 0 then
        color(c or ACCENT)
        cairo_move_to(cr, x, y)
        cairo_line_to(cr, x + w * math.min(pct, 100) / 100, y)
        cairo_stroke(cr)
    end
end

-- Заголовок із лінією; повертає y першого рядка блоку
local function section(y, title)
    text(PAD, y, title, F_SMALL, ACCENT, nil, true)
    color(TEXT, 0.10)
    cairo_set_line_width(cr, 1)
    cairo_move_to(cr, PAD, y + 8); cairo_line_to(cr, W - PAD, y + 8); cairo_stroke(cr)
    return y + CONTENT
end

-- '6.52GiB' -> '6.52 GiB'
local function size(s) return (parse(s):gsub('(%d)(%a)', '%1 %2')) end

-- Датчики шукаються автоматично
local function sensors()
    local found = {}
    local names = {coretemp = 'CPU', k10temp = 'CPU', zenpower = 'CPU', nvme = 'SSD',
                   amdgpu = 'GPU', iwlwifi_1 = 'Wi-Fi', acpitz = 'Board'}
    for i = 0, 20 do
        local base = '/sys/class/hwmon/hwmon' .. i
        local label = names[read(base .. '/name') or '']
        local t = tonumber(read(base .. '/temp1_input') or '')
        if label and t and not found[label] then found[label] = t / 1000 end
    end
    return found
end

local nv_cache, nv_tick = nil, 0
local function gpu()
    for i = 0, 3 do
        local d = '/sys/class/drm/card' .. i
        local vendor = read(d .. '/device/vendor')
        if vendor == '0x10de' then
            if nv_tick % 3 == 0 then
                local p = io.popen('timeout 1 nvidia-smi --query-gpu=utilization.gpu,temperature.gpu --format=csv,noheader,nounits 2>/dev/null')
                local out = p and p:read('*l')
                if p then p:close() end
                local u, t = (out or ''):match('(%d+),%s*(%d+)')
                nv_cache = u and {pct = tonumber(u), value = u .. '%', label = 'GPU', temp = tonumber(t)}
            end
            nv_tick = nv_tick + 1
            if nv_cache then return nv_cache end
        end
    end
    for i = 0, 3 do
        local d = '/sys/class/drm/card' .. i
        local busy = tonumber(read(d .. '/device/gpu_busy_percent') or '')
        if busy then return {pct = busy, value = busy .. '%', label = 'GPU'} end
        -- Intel: без root доступна лише частота
        local act = tonumber(read(d .. '/gt_act_freq_mhz') or '')
        local max = tonumber(read(d .. '/gt_max_freq_mhz') or '')
        if act and max and max > 0 then
            return {pct = act / max * 100, value = tostring(act), label = 'GPU MHz'}
        end
    end
    return {pct = 0, value = '—', label = 'GPU'}
end

local function mounted(point)
    for line in io.lines('/proc/mounts') do
        if line:match('^%S+ (%S+) ') == point then return true end
    end
    return false
end

local function graph(x, y, w, h, hist, peak, c)
    if #hist < 2 then return end
    local step = w / 59
    local start = x + w - step * (#hist - 1)
    cairo_move_to(cr, start, y + h)
    for i, v in ipairs(hist) do
        cairo_line_to(cr, start + step * (i - 1), y + h - h * v / peak)
    end
    cairo_line_to(cr, x + w, y + h)
    cairo_close_path(cr)
    color(c, 0.25)
    cairo_fill(cr)
end

local function push(t, v)
    t[#t + 1] = v
    if #t > 60 then table.remove(t, 1) end
end

local function speed(kib)
    if kib >= 1023.5 then return string.format('%.1f MB/s', kib / 1024) end
    return string.format('%.0f KB/s', kib)
end

-- Батарея: потужність, час і знос прямо з /sys
local power_hist = {}

local function battery_info()
    for _, n in ipairs({'BAT0', 'BAT1', 'BATT'}) do
        local base = '/sys/class/power_supply/' .. n
        local function v(name) return tonumber(read(base .. '/' .. name) or '') end
        if v('capacity') then
            local volts = (v('voltage_min_design') or v('voltage_now') or 0) / 1e6
            local function wh(kind)  -- енергія в Вт·год (деякі батареї дають лише заряд)
                local e = v('energy_' .. kind)
                if e then return e / 1e6 end
                local c = v('charge_' .. kind)
                if c and volts > 0 then return c / 1e6 * volts end
            end
            local watts = v('power_now') and math.abs(v('power_now')) / 1e6
            if not watts and v('current_now') and v('voltage_now') then
                watts = math.abs(v('current_now')) / 1e6 * v('voltage_now') / 1e6
            end
            return {status = read(base .. '/status') or 'Unknown', watts = watts,
                    now = wh('now'), full = wh('full'), design = wh('full_design'),
                    cycles = v('cycle_count'), pct = v('capacity')}
        end
    end
end

-- Час рахується із середньої за 30 замірів потужності, щоб не стрибав
local last_status
local function time_left(b)
    if b.status ~= last_status then power_hist, last_status = {}, b.status end
    if not (b.watts and b.watts > 0.5 and b.now and b.full) then return nil end
    power_hist[#power_hist + 1] = b.watts
    if #power_hist > 30 then table.remove(power_hist, 1) end
    local sum = 0
    for _, w in ipairs(power_hist) do sum = sum + w end
    local avg = sum / #power_hist
    local h, what
    if b.status == 'Discharging' then h, what = b.now / avg, 'left'
    elseif b.status == 'Charging' then h, what = math.max(0, b.full - b.now) / avg, 'to full'
    else return nil end
    local m = math.floor(h * 60 + 0.5)
    return string.format('%d h %02d min %s', math.floor(m / 60), m % 60, what)
end

-- Пінг запускається у фоні, щоб не зупиняти малювання
local PING_HOST = '1.1.1.1'
local ping_file = (os.getenv('XDG_RUNTIME_DIR') or '/tmp') .. '/conky-ping'
local ping_at = 0

local function ping()
    if os.time() - ping_at >= 5 then
        ping_at = os.time()
        os.execute("(LC_ALL=C ping -n -c 1 -W 2 " .. PING_HOST ..
            " | sed -n 's/.*time=\\([0-9.]*\\).*/\\1/p' > '" .. ping_file .. ".tmp'; mv '" ..
            ping_file .. ".tmp' '" .. ping_file .. "') >/dev/null 2>&1 &")
    end
    return tonumber(read(ping_file) or '')
end

-- Обрізання довгої назви без розриву UTF-8 символів
local function shorten(s, max)
    local chars = {}
    for ch in s:gmatch('[%z\1-\127\194-\244][\128-\191]*') do chars[#chars + 1] = ch end
    if #chars <= max then return s end
    return table.concat(chars, '', 1, max - 1) .. '…'
end

local function draw()
    local R = W - PAD  -- правий край

    -- дата й uptime
    text(PAD, 34, 'DATE', F_SMALL, ACCENT, nil, true)
    text(PAD, 60, os.date('%d.%m.%Y'), F_HEAD, TEXT, nil, true)
    text(R, 34, 'UPTIME', F_SMALL, ACCENT, 'right', true)
    text(R, 60, parse('${uptime_short}'), F_HEAD, TEXT, 'right', true)

    -- кільця: крайні впираються в поля
    local cpu, mem = num('${cpu cpu0}'), num('${memperc}')
    local g = gpu()
    local r, cy = 32, 119
    local x0 = PAD + r + 3.5
    local step = (W - 2 * x0) / 2
    ring(x0, cy, r, cpu, cpu .. '%', 'CPU', level(cpu, 70, 90))
    ring(x0 + step, cy, r, mem, mem .. '%', 'RAM', level(mem, 75, 90))
    ring(x0 + 2 * step, cy, r, g.pct, g.value, g.label)
    local y = 186
    text(PAD, y, 'RAM ' .. size('${mem} / ${memmax}'), F_SMALL, DIM)
    text(R, y, 'swap ' .. parse('${swapperc}') .. '%', F_SMALL, DIM, 'right')

    -- температури: дві рівні колонки
    y = section(y + GAP, 'TEMPERATURES')
    local temps = sensors()
    if g.temp then temps.GPU = g.temp end
    local colw = (W - 2 * PAD - 24) / 2
    local i = 0
    for _, name in ipairs({'CPU', 'GPU', 'SSD', 'Wi-Fi', 'Board'}) do
        local t = temps[name]
        if t and i < 4 then
            if i == 2 then y = y + ROW end
            local x = PAD + (i % 2) * (colw + 24)
            text(x, y, name, F_BODY, TEXT)
            text(x + colw, y, string.format('%.0f °C', t), F_BODY, level(t, 75, 90), 'right', true)
            i = i + 1
        end
    end
    if i == 0 then text(PAD, y, 'no sensors found', F_BODY, DIM) end

    -- диски
    y = section(y + GAP, 'DISKS')
    for _, m in ipairs({'/', '/home'}) do
        if m == '/' or mounted(m) then
            local used = num('${fs_used_perc ' .. m .. '}')
            text(PAD, y, m, F_BODY, TEXT)
            text(R, y, size('${fs_used ' .. m .. '} / ${fs_size ' .. m .. '}'), F_SMALL, DIM, 'right')
            bar(PAD, y + 11, W - 2 * PAD, used, level(used, 80, 92))
            y = y + 32
        end
    end
    text(PAD, y, 'read ' .. size('${diskio_read}'), F_SMALL, DIM)
    text(R, y, 'write ' .. size('${diskio_write}'), F_SMALL, DIM, 'right')

    -- мережа
    y = y + GAP
    local title_y = y
    y = section(y, 'NETWORK')
    local iface = parse('${gw_iface}')
    if iface:match('^[%w%-_%.]+$') and read('/sys/class/net/' .. iface .. '/operstate') then
        local down = num('${downspeedf ' .. iface .. '}')
        local up = num('${upspeedf ' .. iface .. '}')
        push(down_hist, down); push(up_hist, up)
        local peak = 100
        for _, v in ipairs(down_hist) do peak = math.max(peak, v) end
        for _, v in ipairs(up_hist) do peak = math.max(peak, v) end
        text(R, title_y, iface, F_SMALL, DIM, 'right')
        if read('/sys/class/net/' .. iface .. '/phy80211/name') then
            local ssid = parse('${wireless_essid ' .. iface .. '}')
            local q = num('${wireless_link_qual_perc ' .. iface .. '}')
            text(PAD, y, shorten(ssid, 28), F_BODY, TEXT, nil, true)
            text(R, y, 'signal ' .. string.format('%.0f%%', q), F_BODY,
                 q < 25 and CRIT or q < 40 and WARN or ACCENT, 'right')
            y = y + ROW + 2
        end
        arrow(PAD + 5, y, 1, ACCENT)
        text(PAD + 16, y, speed(down), F_BODY, ACCENT, nil, true)
        local ux = text(R, y, speed(up), F_BODY, UPLOAD, 'right', true)
        arrow(ux - 11, y, -1, UPLOAD)
        graph(PAD, y + 10, W - 2 * PAD, 36, down_hist, peak, ACCENT)
        graph(PAD, y + 10, W - 2 * PAD, 36, up_hist, peak, UPLOAD)
        color(TEXT, 0.10)
        cairo_set_line_width(cr, 1)
        cairo_move_to(cr, PAD, y + 46); cairo_line_to(cr, R, y + 46); cairo_stroke(cr)
        y = y + 64
        text(PAD, y, 'IP ' .. parse('${addr ' .. iface .. '}'), F_SMALL, DIM)
        local ms = ping()
        text(R, y, ms and string.format('ping %.0f ms', ms) or 'ping —', F_SMALL,
             not ms and WARN or ms >= 100 and WARN or DIM, 'right')
    else
        text(PAD, y, 'not connected', F_BODY, DIM)
    end

    -- батарея
    local b = battery_info()
    if b then
        local title = y + GAP
        y = section(title, 'BATTERY')
        text(R, title, b.status, F_SMALL, DIM, 'right')
        local c = b.pct <= 15 and CRIT or b.pct <= 30 and WARN or ACCENT
        text(PAD, y, b.pct .. '%', F_BODY, c, nil, true)
        if b.watts and b.watts >= 0.05 then text(PAD + 44, y, string.format('%.1f W', b.watts), F_BODY, TEXT) end
        local left = time_left(b)
        if left then text(R, y, left, F_BODY, TEXT, 'right') end
        y = y + ROW
        if b.full and b.design and b.design > 0 then
            local health = math.min(100, b.full / b.design * 100)
            local hc = health < 60 and CRIT or health < 80 and WARN or DIM
            text(PAD, y, string.format('health %.0f%%', health), F_SMALL, hc)
        else
            text(PAD, y, 'health: no data', F_SMALL, DIM)
        end
        if b.cycles and b.cycles > 0 then
            text(R, y, b.cycles .. ' cycles', F_SMALL, DIM, 'right')
        end
    end

    -- процеси
    y = y + GAP
    local cpu_x = R - 72
    text(cpu_x, y, 'CPU %', F_SMALL, DIM, 'right')
    text(R, y, 'RAM %', F_SMALL, DIM, 'right')
    y = section(y, 'TOP PROCESSES')
    for n = 1, 8 do
        local name = parse('${top name ' .. n .. '}'):gsub('%s+$', '')
        text(PAD, y, name, F_BODY, TEXT)
        text(cpu_x, y, parse('${top cpu ' .. n .. '}'):gsub('%s', ''), F_BODY, ACCENT, 'right')
        text(R, y, parse('${top mem ' .. n .. '}'):gsub('%s', ''), F_BODY, DIM, 'right')
        if n < 8 then y = y + ROW end
    end

    -- тло підкладається під готовий вміст, тому висота точно за ним
    local H, rad = y + PAD, 18
    cairo_set_operator(cr, CAIRO_OPERATOR_DEST_OVER)
    cairo_new_sub_path(cr)
    cairo_arc(cr, W - rad, rad, rad, -math.pi / 2, 0)
    cairo_arc(cr, W - rad, H - rad, rad, 0, math.pi / 2)
    cairo_arc(cr, rad, H - rad, rad, math.pi / 2, math.pi)
    cairo_arc(cr, rad, rad, rad, math.pi, math.pi * 1.5)
    cairo_close_path(cr)
    cairo_set_source_rgba(cr, BG[1], BG[2], BG[3], BG[4])
    cairo_fill(cr)
end

-- Кадр малюється в пам'яті й передається Conky цілим.
-- Малювати прямо в conky_surface() не можна (Conky 1.27.3): поверхня кешується,
-- і якщо вікно змінить розмір із запізненням, панель лишається порожньою.
function conky_main()
    if conky_window == nil then return end
    local cs = conky_surface()
    if not cs then return end
    local ww, wh = conky_window.width, conky_window.height

    local frame = cairo_image_surface_create(CAIRO_FORMAT_ARGB32, ww, wh)
    cr = cairo_create(frame)
    local k = ww / W * EXTRA
    cairo_scale(cr, k, k)
    local ok, err = pcall(draw)
    if not ok then print('rings.lua: ' .. tostring(err)) end
    cairo_destroy(cr)

    local out = cairo_create(cs)
    cairo_set_operator(out, CAIRO_OPERATOR_SOURCE)
    cairo_set_source_surface(out, frame, 0, 0)
    cairo_paint(out)
    cairo_destroy(out)
    cairo_surface_flush(cs)  -- обов'язково: інакше кадр не дійде до вікна
    cairo_surface_destroy(frame)
end
