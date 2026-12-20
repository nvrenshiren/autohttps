"""证书匣图标构建。运行 python tools/render_icons.py，同步桌面图标及 Web 图标。

使用标准库按 assets/icon.svg 的 1024 坐标生成 PNG 和 ICO。
小尺寸加宽匣口的留白、放大圆章，避免在托盘和标签页里粘连。
"""
import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "crates/desktop/icons"
PUBLIC = ROOT / "frontend/public"

GREEN = (0x00, 0x79, 0x57)
DARK = (0x00, 0x64, 0x48)
PAPER = (255, 255, 255, 255)
RIBBON = ((504, 408), (456, 536), (512, 516), (544, 556), (560, 420),
          (576, 556), (608, 516), (664, 536), (616, 408))


def rounded_rect(x, y, left, top, right, bottom, radius):
    dx = max(left + radius - x, x - right + radius, 0)
    dy = max(top + radius - y, y - bottom + radius, 0)
    return dx * dx + dy * dy <= radius * radius


def gradient(start, end, t):
    return (*(round(a + (b - a) * t) for a, b in zip(start, end)), 255)


def in_ribbon(x, y):
    inside = False
    x0, y0 = RIBBON[-1]
    for x1, y1 in RIBBON:
        if (y0 > y) != (y1 > y) and x < x0 + (x1 - x0) * (y - y0) / (y1 - y0):
            inside = not inside
        x0, y0 = x1, y1
    return inside


def make_shade(small=False):
    angle = math.radians(7)
    cos, sin = math.cos(angle), math.sin(angle)
    seal_r = 104 if small else 92
    lip = 736 if small else 704

    def shade(x, y):
        if not rounded_rect(x, y, 0, 0, 1024, 1024, 224):
            return (0, 0, 0, 0)

        dx = abs(x - 512)
        if y >= lip - dx * (lip - 504) / 320 and rounded_rect(x, y, 128, 504, 896, 880, 64):
            return PAPER
        if y <= 636 - dx / 2:
            if rounded_rect(x, y, 304, 224, 816, 672, 44):
                if (x - 560) ** 2 + (y - 364) ** 2 <= seal_r ** 2:
                    return (*DARK, 255)
                if 408 <= y <= 556 and in_ribbon(x, y):
                    return (*GREEN, 255)
                return PAPER
            # 反向旋转到后排证书的局部坐标。
            u = (x - 184) * cos - (y - 172) * sin
            v = (x - 184) * sin + (y - 172) * cos
            if rounded_rect(u, v, 0, 0, 512, 512, 44):
                return gradient((198, 245, 85), (177, 198, 64), v / 512)
        return gradient(GREEN, DARK, y / 1024)
    return shade

def render_png(path, out_size, shade, src, AA):
    scale = src / out_size
    raw = bytearray()
    for yy in range(out_size):
        raw.append(0)
        for xx in range(out_size):
            acc = [0, 0, 0, 0]; n = 0
            for sy in range(AA):
                for sx in range(AA):
                    fx = (xx + (sx + 0.5) / AA) * scale; fy = (yy + (sy + 0.5) / AA) * scale
                    c = shade(fx, fy); a = c[3] / 255
                    acc[0] += c[0] * a; acc[1] += c[1] * a; acc[2] += c[2] * a; acc[3] += c[3]; n += 1
            A = acc[3] / n
            r = g = b = 0
            if A > 0:
                r = round(acc[0] / n * 255 / A); g = round(acc[1] / n * 255 / A); b = round(acc[2] / n * 255 / A)
            raw.extend((r, g, b, round(A)))
    def chunk(tag, data):
        c = tag + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    png = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", out_size, out_size, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))
    open(path, "wb").write(png)

def pack_ico(path, frames):
    header = struct.pack("<HHH", 0, 1, len(frames))
    offset = 6 + 16 * len(frames)
    entries = b""; blob = b""
    for s, data in frames:
        w = 0 if s >= 256 else s
        entries += struct.pack("<BBBBHHII", w, w, 0, 0, 1, 32, len(data), offset)
        blob += data; offset += len(data)
    open(path, "wb").write(header + entries + blob)

def main():
    main_shade = make_shade()
    small_shade = make_shade(small=True)
    jobs = [  # (文件名, 尺寸, 几何, 超采样)
        ("icon.png", 1024, main_shade, 2),
        ("128x128@2x.png", 256, main_shade, 4),
        ("128x128.png", 128, main_shade, 8),
        ("64x64.png", 64, main_shade, 16),
        ("48x48.png", 48, main_shade, 21),
        ("32x32.png", 32, small_shade, 32),
        ("24x24.png", 24, small_shade, 42),
        ("16x16.png", 16, small_shade, 64),
    ]
    for name, size, shade, aa in jobs:
        render_png(f"{OUT_DIR}/{name}", size, shade, 1024, aa)
        print(f"  {name} ({size}x{size}, AA x{aa})")
    pack_ico(f"{OUT_DIR}/icon.ico", [
        (s, open(f"{OUT_DIR}/{n}", "rb").read())
        for s, n in [(16, "16x16.png"), (24, "24x24.png"), (32, "32x32.png"), (48, "48x48.png"),
                     (64, "64x64.png"), (128, "128x128.png"), (256, "128x128@2x.png")]
    ])
    print("  icon.ico (16/24/32/48/64/128/256)")
    (PUBLIC / "icon.svg").write_bytes((ROOT / "assets/icon.svg").read_bytes())
    (PUBLIC / "favicon-32.png").write_bytes((OUT_DIR / "32x32.png").read_bytes())

if __name__ == "__main__":
    main()
