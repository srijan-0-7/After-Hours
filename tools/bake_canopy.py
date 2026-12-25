"""Bake separate ground and tree heights for the distant campus from the game's tiles."""
from pathlib import Path
import base64, gzip, json
import numpy as np

site = Path(__file__).resolve().parents[1] / 'site'
world = json.loads((site / 'world.json').read_bytes())
size, height = world['tile'], world['h']
trees = np.zeros(256, bool)
for index, (name, *_) in enumerate(world['palette']):
    trees[index] = name.endswith(('_leaves', '_log')) or name == 'vine'
rows = (world['z1'] - world['z0'] + 1) // 4
cols = (world['x1'] - world['x0'] + 1) // 4
result = np.zeros((rows, cols, 2), np.uint8)

def cells(a):
    return a.reshape(size//4, 4, size//4, 4).transpose(0,2,1,3).reshape(size//4, size//4, 16)

for path in sorted((site/'tiles').glob('t_*_*.txt')):
    _, x, z = path.stem.split('_')
    x, z = int(x)*size//4, int(z)*size//4
    tile = np.frombuffer(gzip.decompress(base64.b64decode(path.read_bytes())), dtype=np.uint8).reshape(size,size,height)
    top = height - 1 - np.argmax(tile[:,:,::-1] != 0, axis=2)
    leaf = trees[np.take_along_axis(tile,top[:,:,None],axis=2)[:,:,0]]
    # 255 marks enclosed voxels, including interiors of dense tree crowns.
    solid = (tile != 0) & (tile != 255) & ~trees[tile]
    ground = height - 1 - np.argmax(solid[:,:,::-1], axis=2)
    tree = leaf & (top >= ground + 4) & (ground >= 1)
    base = np.median(cells(np.where(tree,ground,top)),axis=2)
    crown = np.max(cells(np.where(tree,top,0)),axis=2)
    keep = (cells(tree).sum(axis=2) >= 4) & (crown >= base+4)
    out = result[z:z+size//4,x:x+size//4]
    h,w = out.shape[:2]
    out[:,:,0] = np.where(keep,base,0)[:h,:w]
    out[:,:,1] = np.where(keep,crown,0)[:h,:w]
(site/'look'/'canopy.bin').write_bytes(result.tobytes())
print('Tree cells', np.count_nonzero(result[:,:,1]),'of',rows*cols)
