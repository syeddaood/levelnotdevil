# python3 games-audit/tools/compare.py: compares games-audit/after/*.png with games-audit/baseline/*.png.
# Pages that grew are compared again with the part below the change shifted, ignoring the
# slight colour drift of the page's height-stretched background gradient (threshold 40/255).
import os
from PIL import Image, ImageChops
B, A = 'games-audit/baseline', 'games-audit/after'
def strong(im, t=40): return im.convert('L').point(lambda v: 255 if v > t else 0).getbbox()
for f in sorted(os.listdir(B)):
    if not f.endswith('.png'): continue
    x = Image.open(os.path.join(B, f)).convert('RGB'); y = Image.open(os.path.join(A, f)).convert('RGB')
    W = x.size[0]; d = y.size[1] - x.size[1]
    if d == 0:
        box = ImageChops.difference(x, y).getbbox()
        print(f'{f:16} same height; changed area {box}')
        continue
    first = ImageChops.difference(x, y.crop((0, 0) + x.size)).getbbox()[1]
    if f.startswith('home'):  # the change is in the footer: compare everything above it unshifted
        r = strong(ImageChops.difference(x.crop((0, 0, W, x.size[1] - 400)), y.crop((0, 0, W, x.size[1] - 400))))
        print(f'{f:16} {d:+d}px (footer link); above the footer: {"identical" if r is None else r}')
    else:  # the change is the nav: compare everything below it, shifted
        r = strong(ImageChops.difference(x.crop((0, 130, W, x.size[1])), y.crop((0, 130 + d, W, y.size[1]))))
        print(f'{f:16} {d:+d}px (nav wraps one more line); below the nav: {"identical" if r is None else r}')
