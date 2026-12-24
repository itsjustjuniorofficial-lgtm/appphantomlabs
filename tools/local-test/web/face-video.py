"""Makes out/face.y4m: a pretend camera for web/pushups.js. A face (the public
domain NASA portrait that ships with scikit-image) gets bigger and smaller like
it does over a phone on the floor: 1.5 s still, then 5 push-ups, on repeat."""
import io, math, os, subprocess, sys, tempfile, zipfile
import numpy as np
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'out', 'face.y4m')
with tempfile.TemporaryDirectory() as d:
    subprocess.run([sys.executable, '-m', 'pip', 'download', '--no-deps', '--only-binary', ':all:', '-q', '-d', d, 'scikit-image==0.25.2'], check=True)
    wheel = zipfile.ZipFile(os.path.join(d, os.listdir(d)[0]))
    img = Image.open(io.BytesIO(wheel.read('skimage/data/astronaut.png'))).convert('RGB')

W, H, FPS = 640, 480, 15
CX, CY, FACE = 222, 110, 92  # the face in the picture: middle and width

def frame(share):
    """The face, `share` of the picture's height wide, in the middle."""
    k = FACE / (share * H)
    box = (CX - W * k / 2, CY - H * k / 2, CX + W * k / 2, CY + H * k / 2)
    rgb = np.asarray(img.transform((W, H), Image.AFFINE, (k, 0, box[0], 0, k, box[1]), Image.BILINEAR, fillcolor=(120, 120, 120)), dtype=np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    y = 16 + 0.257 * r + 0.504 * g + 0.098 * b
    u = 128 - 0.148 * r - 0.291 * g + 0.439 * b
    v = 128 + 0.439 * r - 0.368 * g - 0.071 * b
    half = lambda p: p.reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3))
    return b'FRAME\n' + b''.join(np.clip(p, 0, 255).astype(np.uint8).tobytes() for p in (y, half(u), half(v)))

sizes = [0.28] * int(1.5 * FPS)
for _ in range(5):
    n = int(1.4 * FPS)
    sizes += [0.28 + 0.27 * (1 - math.cos(2 * math.pi * i / n)) / 2 for i in range(n)]
with open(out, 'wb') as f:
    f.write(f'YUV4MPEG2 W{W} H{H} F{FPS}:1 Ip A1:1 C420jpeg\n'.encode())
    for s in sizes:
        f.write(frame(s))
print('made', os.path.normpath(out), len(sizes), 'pictures')
