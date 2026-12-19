"""Offline modelling of the smooth parts: signed distance fields -> marching cubes ->
decimation -> normals from the SDF gradient -> raw GLB. Coordinates match the page."""
import math, json, struct, sys, time
import numpy as np
from scipy import ndimage
from skimage import measure, draw
import fast_simplification

PI = math.pi
S_REAR, S_FRONT, BF, SW, SH, SB, TOPF, GUIDE_Y, FW = -8.9, 10.2, -1.55, 2.85, 1.02, -1.53, -1.56, -1.955, 2.5
GA = 13 * PI / 180; SN, CS = math.sin(GA), math.cos(GA)
NV = (CS, -SN); DV = (-SN, -CS); M0 = (-4.35, -1.1); GL = 10.8
GF, GFI, GB, GBO = 2.32, 1.82, -1.82, -3.4

def P(o, s): return (M0[0] + o * NV[0] + s * DV[0], M0[1] + o * NV[1] + s * DV[1])
def PY(o, y):
    s = (y - (M0[1] + o * NV[1])) / DV[1]; return P(o, s)

# ---------------------------------------------------------------- 2D profiles
def trace(pts, seg=28):
    n = len(pts); out = []
    for i in range(n):
        x, y = pts[i][0], pts[i][1]; r = pts[i][2] if len(pts[i]) > 2 else 0
        if r > 0:
            a, b = pts[(i - 1) % n], pts[(i + 1) % n]
            ax, ay = a[0] - x, a[1] - y; la = math.hypot(ax, ay)
            bx, by = b[0] - x, b[1] - y; lb = math.hypot(bx, by)
            rr = min(r, la * .5, lb * .5)
            p1 = (x + ax / la * rr, y + ay / la * rr); p2 = (x + bx / lb * rr, y + by / lb * rr)
            for k in range(seg + 1):
                t = k / seg
                out.append(((1 - t) ** 2 * p1[0] + 2 * (1 - t) * t * x + t * t * p2[0],
                            (1 - t) ** 2 * p1[1] + 2 * (1 - t) * t * y + t * t * p2[1]))
        else:
            out.append((x, y))
    return np.array(out)

import ctypes
from pathlib import Path
_lib = ctypes.CDLL(str(Path(__file__).with_name('libsdf2d.so')))
_lib.sdf_grid.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_float, ctypes.c_float, ctypes.c_float, ctypes.c_int, ctypes.c_int, ctypes.c_void_p]
def _segs(loop):
    a = np.asarray(loop, np.float32); b = np.roll(a, -1, 0); return np.hstack([a, b])
class F2:
    """exact signed 2D distance field (even-odd over all loops), sampled bilinearly"""
    def __init__(self, polys, holes=(), res=.005, pad=.6, circles=(), hole_circles=()):
        loops = [trace(p) for p in polys] + [np.asarray(h, float) if len(h[0]) == 2 and not any(len(q) > 2 for q in h) and len(h) > 40 else trace(h) for h in holes]
        allp = np.vstack(loops[:len(polys)])
        self.x0, self.y0 = allp[:, 0].min() - pad, allp[:, 1].min() - pad
        x1, y1 = allp[:, 0].max() + pad, allp[:, 1].max() + pad
        self.res = res
        nx, ny = int((x1 - self.x0) / res) + 1, int((y1 - self.y0) / res) + 1
        segs = np.ascontiguousarray(np.vstack([_segs(l) for l in loops]), np.float32)
        out = np.empty((ny, nx), np.float32)
        _lib.sdf_grid(segs.ctypes.data, len(segs), self.x0, self.y0, res, nx, ny, out.ctypes.data)
        self.f = out
    def __call__(self, X, Y):
        return ndimage.map_coordinates(self.f, [(Y - self.y0) / self.res, (X - self.x0) / self.res], order=1, mode='nearest')

# ---------------------------------------------------------------- SDF ops
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ext_round(d2, z, h, r):
    dd = d2 + r; zz = np.abs(z) - (h - r)
    return np.sqrt(np.maximum(dd, 0) ** 2 + np.maximum(zz, 0) ** 2) + np.minimum(np.maximum(dd, zz), 0) - r
def rbox(X, Y, Z, c, half, r=0., rotz=0.):
    x, y, z = X - c[0], Y - c[1], Z - c[2]
    if rotz:
        ca, sa = math.cos(-rotz), math.sin(-rotz); x, y = x * ca - y * sa, x * sa + y * ca
    qx, qy, qz = np.abs(x) - (half[0] - r), np.abs(y) - (half[1] - r), np.abs(z) - (half[2] - r)
    o = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
    return o + np.minimum(np.maximum(np.maximum(qx, qy), qz), 0) - r
def cylx(X, Y, Z, x0, x1, cy, cz, r):
    d1 = np.sqrt((Y - cy) ** 2 + (Z - cz) ** 2) - r; d2 = np.maximum(x0 - X, X - x1)
    return np.sqrt(np.maximum(d1, 0) ** 2 + np.maximum(d2, 0) ** 2) + np.minimum(np.maximum(d1, d2), 0)
def cylz(X, Y, Z, cx, cy, z0, z1, r, er=0.):
    d1 = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2) - (r - er); zc = (z0 + z1) / 2; d2 = np.abs(Z - zc) - ((z1 - z0) / 2 - er)
    return np.sqrt(np.maximum(d1, 0) ** 2 + np.maximum(d2, 0) ** 2) + np.minimum(np.maximum(d1, d2), 0) - er

# ---------------------------------------------------------------- meshing
def mesh_sdf(name, sdf, lo, hi, h, target, uvmode='tri', split=None):
    t0 = time.time()
    xs = np.arange(lo[0], hi[0] + h, h, dtype=np.float32); ys = np.arange(lo[1], hi[1] + h, h, dtype=np.float32); zs = np.arange(lo[2], hi[2] + h, h, dtype=np.float32)
    vol = np.empty((len(xs), len(ys), len(zs)), np.float32)
    step = max(1, int(1.5e6 / (len(ys) * len(zs))))
    for i in range(0, len(xs), step):
        X, Y, Z = np.meshgrid(xs[i:i + step], ys, zs, indexing='ij')
        vol[i:i + step] = sdf(X, Y, Z)
    vol[0], vol[-1], vol[:, 0], vol[:, -1], vol[:, :, 0], vol[:, :, -1] = 1, 1, 1, 1, 1, 1
    v, f, _, _ = measure.marching_cubes(vol, 0., spacing=(h, h, h))
    v += np.array([xs[0], ys[0], zs[0]], np.float32)
    n0 = len(f)
    red = max(0., 1 - target / len(f))
    if red > 0:
        v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=red, agg=6)
    # orientation: positive volume
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    vol6 = np.einsum('ij,ij->i', a, np.cross(b, c)).sum()
    if vol6 < 0: f = f[:, ::-1].copy()
    # normals from the SDF gradient
    e = h * .9; X, Y, Z = v[:, 0], v[:, 1], v[:, 2]
    g = np.stack([sdf(X + e, Y, Z) - sdf(X - e, Y, Z), sdf(X, Y + e, Z) - sdf(X, Y - e, Z), sdf(X, Y, Z + e) - sdf(X, Y, Z - e)], 1)
    nrm = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    if uvmode == 'xy':
        uv = v[:, :2].copy()
    else:
        ax = np.abs(nrm).argmax(1)
        uv = np.where((ax == 2)[:, None], v[:, [0, 1]], np.where((ax == 1)[:, None], v[:, [0, 2]], v[:, [2, 1]]))
    print(f'{name}: grid {vol.shape} mc {n0} -> {len(f)} tris, {time.time() - t0:.1f}s', flush=True)
    out = {name: (v.astype(np.float32), nrm.astype(np.float32), uv.astype(np.float32), f.astype(np.uint32))}
    if split:  # split triangles into two meshes by a predicate on centroids
        cen = v[f].mean(1); m = split[1](cen[:, 0], cen[:, 1], cen[:, 2])
        for nm, sel in ((name, ~m), (split[0], m)):
            ff = f[sel]; used = np.unique(ff); remap = -np.ones(len(v), np.int64); remap[used] = np.arange(len(used))
            out[nm] = (v[used].astype(np.float32), nrm[used].astype(np.float32), uv[used].astype(np.float32), remap[ff].astype(np.uint32))
    return out

def write_glb(path, meshes):
    bin_ = bytearray(); views = []; accs = []; nodes = []; mlist = []
    def push(arr, target):
        nonlocal bin_
        while len(bin_) % 4: bin_ += b'\0'
        off = len(bin_); bin_ += arr.tobytes(); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes, 'target': target}); return len(views) - 1
    for name, (v, n, uv, f) in meshes.items():
        pa = len(accs); accs.append({'bufferView': push(v, 34962), 'componentType': 5126, 'count': len(v), 'type': 'VEC3', 'min': v.min(0).tolist(), 'max': v.max(0).tolist()})
        na = len(accs); accs.append({'bufferView': push(n, 34962), 'componentType': 5126, 'count': len(n), 'type': 'VEC3'})
        ta = len(accs); accs.append({'bufferView': push(uv, 34962), 'componentType': 5126, 'count': len(uv), 'type': 'VEC2'})
        ia = len(accs); accs.append({'bufferView': push(f.reshape(-1), 34963), 'componentType': 5125, 'count': f.size, 'type': 'SCALAR'})
        mlist.append({'name': name, 'primitives': [{'attributes': {'POSITION': pa, 'NORMAL': na, 'TEXCOORD_0': ta}, 'indices': ia, 'mode': 4}]})
        nodes.append({'name': name, 'mesh': len(mlist) - 1})
    while len(bin_) % 4: bin_ += b'\0'
    js = {'asset': {'version': '2.0', 'generator': 'sdf-build'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': mlist,
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4: jb += b' '
    with open(path, 'wb') as fo:
        fo.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(bin_)))
        fo.write(struct.pack('<II', len(jb), 0x4E4F534A)); fo.write(jb)
        fo.write(struct.pack('<II', len(bin_), 0x004E4942)); fo.write(bin_)
