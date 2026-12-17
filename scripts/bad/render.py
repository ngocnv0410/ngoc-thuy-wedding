"""Offline BAD renderer. Only the archived wedding rigs use this joint layout."""

from pathlib import Path
from hashlib import sha256
import json, struct, io, ctypes, sys
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter1d

# Fail before sending buffers from incompatible assets to the native rasterizer.
for filename, digest in {
    "bride.glb": "f5741ffd397a59b25adbf65a426f8d0ecec33e2e83012346396d2413fa1c9c29",
    "groom.glb": "df17cfb52a3ea84a9bcc2b4f153253acde3b6aa3cf5d4391da01005dfe6a4c61",
    "badInPlaceMotion.json": "1b030f509914e7b21593b3407c5825f173abab21b2823e868879748b3c4bc750",
}.items():
    if sha256(Path(filename).read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected version of {filename}")
motion = json.load(open("badInPlaceMotion.json"))


class Actor:
    def __init__(self, name):
        self.name = name
        f = open(name + ".glb", "rb")
        f.seek(12)
        n = struct.unpack("<I", f.read(4))[0]
        f.read(4)
        g = json.loads(f.read(n))
        f.read(8)
        b = f.read()
        f.close()

        def buf(i):
            v = g["bufferViews"][i]
            o = v.get("byteOffset", 0)
            return b[o : o + v["byteLength"]]

        def acc(i):
            a = g["accessors"][i]
            return np.frombuffer(
                buf(a["bufferView"]),
                {5126: "f", 5123: "H", 5125: "I", 5121: "B"}[a["componentType"]],
                offset=a.get("byteOffset", 0),
            ).reshape(a["count"], -1)

        p = g["meshes"][0]["primitives"][0]
        self.tex = np.array(
            Image.open(
                io.BytesIO(buf(g["images"][g["textures"][0]["source"]]["bufferView"]))
            ).convert("RGB")
        )
        self.pos, self.uv, self.j, self.w = [
            acc(p["attributes"][k])
            for k in ["POSITION", "TEXCOORD_0", "JOINTS_0", "WEIGHTS_0"]
        ]
        self.tri = acc(p["indices"]).reshape(-1, 3).astype("i")
        skin = g["skins"][0]
        self.idx = skin["joints"]
        self.inv = acc(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.nodes = g["nodes"]
        self.names = [x["name"] for x in self.nodes]
        self.parents = {
            k: i for i, x in enumerate(self.nodes) for k in x.get("children", [])
        }
        self.base = np.tile(np.eye(4), (len(self.nodes), 1, 1))
        for i, x in enumerate(self.nodes):
            self.base[i, :3, 3] = x.get("translation", [0] * 3)
            self.base[i, :3, :3] = R.from_quat(
                x.get("rotation", [0, 0, 0, 1])
            ).as_matrix() * x.get("scale", [1] * 3)
        d = motion["retargeted"][name]
        self.bi = [self.names.index(k) for k in d["bones"]]
        self.q = np.array(d["frames"]).reshape(len(d["frames"]), -1, 5) / d["scale"]

    def pose(self, t):
        m = self.base.copy()
        if t >= 0:
            j = int(t)
            q = self.q[j] * (1 - t + j) + self.q[min(j + 1, 821)] * (t - j)
            m[self.bi, :3, :3] = R.from_quat(q[:, :4]).as_matrix()
            m[self.bi, :3, 1] *= q[:, 4, None]
        for i in sorted(self.parents, reverse=True):
            m[i] = m[self.parents[i]] @ m[i]
        return m


lib = ctypes.CDLL("./draw.so")
lib.draw.restype = lib.skin.restype = None


def ptr(x):
    return ctypes.c_void_p(x.ctypes.data)


def unit(x):
    return x / np.maximum(1e-8, np.linalg.norm(x, axis=-1, keepdims=True))


actors = [Actor("groom"), Actor("bride")]
for a in actors:
    a.j = a.j.astype("i")
    a.isg = a.name == "groom"
    arms = [
        k
        for k, i in enumerate(a.idx)
        if a.names[i].startswith(("upperArm", "forearm", "hand"))
        or a.isg
        and (2 <= i <= 13 or 18 <= i <= 29)
    ]
    weight = (np.isin(a.j, arms) * a.w).sum(1)
    # Remove the original sleeves and bind remaining seam vertices to the torso.
    a.tri = a.tri[weight[a.tri].mean(1) < (0.46 if a.isg else 0.25)]
    a.j[np.isin(a.j, arms)] = a.idx.index(a.names.index("spine"))
    # Keep successive quaternions on the same hemisphere before filtering.
    q = a.q

    signs = np.cumprod(
        np.where((q[1:, :, :4] * q[:-1, :, :4]).sum(2) < 0, -1, 1), axis=0
    )
    q[1:, :, :4] *= signs[:, :, None]
    a.q = gaussian_filter1d(q, 0.75, axis=0)


def draw(v, t, uv, tex=None):
    v = np.ascontiguousarray((v * [scale, -scale, scale] + offset) * ss, "f")
    uv = np.ascontiguousarray(uv, "f")
    lib.draw(
        W,
        H,
        ptr(im),
        ptr(z),
        len(t),
        ptr(t),
        ptr(v),
        ptr(uv),
        0 if tex is None else len(tex),
        ptr(im if tex is None else tex),
    )


def render(i):
    global W, H, im, z, scale, offset, ss
    ss = 4
    W, H = 352 * ss, 264 * ss
    im = np.zeros((H, W, 4), "B")
    z = np.full((H, W), -1000, "f")
    t = min(821, i * 1.25)
    for a in actors:
        m = a.pose(t)
        skin = np.ascontiguousarray(m[a.idx] @ a.inv, "f")
        v = np.zeros_like(a.pos)
        lib.skin(len(v), ptr(a.pos), ptr(a.j), ptr(a.w), ptr(skin), ptr(v))
        scale = 130 if a.isg else 137
        offset = [90 if a.isg else 243, 246 + scale * v[:, 1].min(), 0]
        draw(v, a.tri, a.uv, a.tex)
        arms(a, m, t)
    img = Image.fromarray(im)
    if "samples" in sys.argv:
        bg = Image.new("RGB", img.size, "#fff9ef")
        bg.paste(img, mask=img.getchannel("A"))
        bg.resize((704, 528), Image.Resampling.LANCZOS).save(f"s{i}.png")
    else:
        img.resize((352, 264), Image.Resampling.LANCZOS).save(
            f"frames/bad-{i:04}.png", compress_level=2
        )


dirs = unit(
    gaussian_filter1d(
        np.array(motion["frames"])[:, 13:25].reshape(-1, 2, 2, 3) / 1000,
        1.25,
        axis=0,
        mode="wrap",
    )
)
theta = np.arange(24) * np.pi / 12


def tube(p, q, r, s, color, roundEnds=True):
    d = unit(q - p)
    u = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < 0.95 else [1, 0, 0]))
    v = np.cross(d, u)
    ring = np.cos(theta)[:, None] * u + np.sin(theta)[:, None] * v
    angle = (
        np.linspace(-np.pi / 2, np.pi / 2, 14)[:, None, None]
        if roundEnds
        else np.array([0, 0])[:, None, None]
    )
    rad = np.where(np.arange(len(angle))[:, None, None] < len(angle) // 2, r, s)
    center = np.where(np.arange(len(angle))[:, None, None] < len(angle) // 2, p, q)
    norm = ring * np.cos(angle) + d * np.sin(angle)
    xyz = center + rad * norm
    light = (
        0.82
        + 0.22 * (norm @ [-0.35, 0.68, 0.64])
        + 0.065 * np.maximum(0, norm @ [0.55, 0.65, 0.52]) ** 8
    )
    rgb = light[:, :, None] * color
    b = np.arange(24 * (len(angle) - 1))
    c = b + 1 - (b % 24 == 23) * 24
    tri = np.column_stack([b, c, b + 24, c, c + 24, b + 24]).reshape(-1, 3).astype("i")
    draw(xyz.reshape(-1, 3), tri, rgb.reshape(-1, 3))


def arms(a, m, t):
    def bone(key):
        return m[a.names.index(key), :3, 3]

    j = int(t)
    pose = unit(dirs[j] * (1 - t + j) + dirs[min(821, j + 1)] * (t - j))
    skin = [255, 193, 161]
    jacket = [121, 84, 69]
    lace = [255, 249, 238]
    across = unit(bone("upperArmR") - bone("upperArmL"))
    forward = unit(np.cross(across, [0, 1, 0]))
    up = np.cross(forward, across)
    for k, side in enumerate(["L", "R"]):
        out = across * (2 * k - 1)
        shoulder = bone("upperArm" + side) - out * 0.014 + forward * 0.026
        u, v = pose[k]
        # Keep elbows outside the bodice, redirect inward swings towards the camera.
        # The veil sits close to the back of the arm. Preserve visible side travel.
        reach = max(0, -u @ forward)
        u = unit(
            u
            + out
            * max(
                0,
                (0.33 if not a.isg else 0.16)
                - u @ out
                - 0.85 * max(0, u @ forward)
                + reach * 0.55,
            )
            + forward
            * (max(0, -u @ out) * 0.55 + reach * (1.12 if not a.isg else 0.54))
        )
        v = unit(v + forward * max(0, -v @ forward) * (0.96 if not a.isg else 0.4))
        # Cross at cheek height, then draw in to the chest.
        cross = np.exp(-(((t - 120) / 6.5) ** 2))
        u = unit(u + cross * (-out * 0.48 + up * 0.14))
        v = unit(v + cross * (-out * 0.51 + up * 0.48 + forward * 0.38))
        if not a.isg:
            u = unit(u + forward * max(0, -u @ up) * 0.48)
            v = unit(v + forward * max(0, -v @ up) * 0.42)
        if k == 0:
            accent = np.exp(-(((t - 526) / 25) ** 4))
            u = unit(u + accent * (out * 0.82 - up * 0.51))
            v = unit(v + accent * (forward * 0.82 - up * 0.55))
        elbow = shoulder + u * 0.188
        if v @ out < 0:
            v = unit(v + forward * max(0, 0.38 - v @ forward) * min(1, -2 * v @ out))
        bend = u @ v
        if bend < -0.72:
            v = unit(-0.72 * u + 0.694 * unit(v - bend * u))
        wrist = elbow + v * 0.174
        hand = unit(v * 0.86 + forward * 0.14)
        r = 0.067 if a.isg else 0.046
        fabric = jacket if a.isg else skin
        tube(shoulder, elbow, r, r * 0.88, fabric)
        if not a.isg:
            tube(shoulder, shoulder + u * 0.052, 0.06, 0.055, lace)
        tube(elbow, wrist, r * 0.92, r * 0.76, fabric)
        if a.isg:
            tube(wrist - v * 0.03, wrist, 0.054, 0.054, jacket, False)
            tube(wrist, wrist + v * 0.022, 0.047, 0.046, lace, False)
        palm = wrist + hand * (0.058 if a.isg else 0.036)
        tube(
            palm - hand * 0.017,
            palm + hand * 0.011,
            0.045 if a.isg else 0.04,
            0.044 if a.isg else 0.039,
            skin,
        )
        thumb = unit(up - hand * (hand @ up) + forward * 0.32 - out * 0.24)
        tube(
            palm + thumb * 0.032 - hand * 0.018,
            palm + thumb * 0.037 + hand * 0.003,
            0.021,
            0.019,
            skin,
        )


if __name__ == "__main__":
    Path("frames").mkdir(exist_ok=True)
    import multiprocessing as mp

    with mp.get_context("fork").Pool(6) as pool:
        pool.map(
            render,
            list(map(int, sys.argv[2:])) if "samples" in sys.argv else range(658),
        )
