"""Turns the pink wall behind Abu Talib into circuit-board blue. The person is left exactly as photographed.
   python3 scripts/photo.py   (reads scripts/photo.jpg, writes public/abu-talib.webp)"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def blur(m, r):
    return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))).astype(float) / 255

im = Image.open('scripts/photo.jpg').convert('RGB')
a = np.asarray(im).astype(float) / 255
H, W = a.shape[:2]
# Rough outline of the person: colour alone decides only near its edge
person = Image.new('L', im.size, 0)
d = ImageDraw.Draw(person)
d.polygon([(0,1000),(60,900),(100,860),(200,770),(345,690),(362,640),(340,590),(285,540),(272,440),(320,350),(400,270),(480,232),(600,245),(740,300),(800,370),(822,470),(800,560),(778,610),(778,690),(755,730),(748,860),(800,900),(900,940),(1000,915),(1086,905),(1086,1448),(0,1448)], fill=255)
d.polygon([(180,960),(215,930),(300,930),(360,880),(400,870),(420,900),(412,975),(440,985),(405,1040),(330,1050),(130,1085),(178,1010)], fill=0)
inside = np.asarray(person) > 0
sure = np.asarray(person.filter(ImageFilter.MinFilter(51))) > 0
near = np.asarray(person.filter(ImageFilter.MaxFilter(61))) > 0

mx, mn = a.max(2), a.min(2)
c = mx - mn + 1e-6
hue = np.where(mx == a[..., 0], ((a[..., 1] - a[..., 2]) / c * 60), 180)
sm = blur((hue + 90) / 360, 1.2) * 360 - 90
wall = np.clip((14.5 - sm) / 5, 0, 1) * np.clip((sm + 40) / 10, 0, 1)   # wall 355-7 deg, skin about 22
wall[sure] = 0
# Places where the metal, a fingertip or shaded skin picked up the wall's own pink
keep = Image.new('L', im.size, 0)
k = ImageDraw.Draw(keep)
for poly in ([(0,915),(40,872),(66,860),(92,876),(140,925),(182,985),(180,1015),(150,1065),(128,1076),(60,1000),(0,975)],
             [(420,850),(486,850),(484,940),(470,974),(440,972),(428,984),(412,972),(414,940),(430,905)],
             [(366,520),(420,520),(420,700),(372,690),(350,680),(349,655),(364,645)],
             [(700,760),(752,740),(748,830),(735,870),(700,880)],
             [(108,1090),(200,1064),(330,1056),(402,1040),(420,985),(470,975),(520,1100),(100,1150)],
             [(752,892),(810,892),(850,905),(892,942),(1000,908),(1086,897),(1086,1000),(760,1000)]):
    k.polygon(poly, fill=255)
keep = blur((np.asarray(keep) > 0).astype(float), 1.5)
gap = Image.new('L', im.size, 0)
ImageDraw.Draw(gap).polygon([(0,600),(230,600),(210,740),(150,795),(100,845),(70,855),(20,880),(0,905)], fill=255)
wall[~near] = 1
wall[np.asarray(gap) > 0] = 1
wall = blur(wall, 0.9) * (1 - keep)
lum = (a * [0.3, 0.59, 0.11]).sum(2)
sat = np.clip(c / (mx + 1e-6) / 0.3, 0, 1)                                # keeps the white doodles white
t = np.clip(lum / 0.62, 0, 1)
stops = np.array([[0.0, 0.004, 0.012, 0.035], [0.18, 0.022, 0.085, 0.235], [0.4, 0.05, 0.2, 0.5], [0.72, 0.17, 0.42, 0.8], [1.0, 0.5, 0.72, 0.97]])
blue = np.stack([np.interp(t, stops[:, 0], stops[:, i]) for i in (1, 2, 3)], 2)
dark = np.where(near, np.clip((lum - 0.085) / 0.06, 0, 1), 1)                # hair and shirt stay black
k = (wall * dark * np.where(near, 1, sat) * np.where(lum > 0.62, sat, 1))[..., None]
out = a * (1 - k) + blue * k
Image.fromarray((out.clip(0, 1) * 255).astype('uint8')).save('public/abu-talib.webp', quality=88, method=6)
