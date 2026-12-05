"""
Modelo del mate para La Virola. Genera public/models/mate.glb con, para cada forma:

  Body_<forma>          calabaza prolija (para cuero y madera)
  BodyNatural_<forma>   calabaza con irregularidades (para el material calabaza)
  Foot_<forma>          pie de metal (solo imperial y torpedo)
  Stitches_<forma>      costura del cuero, debajo de la virola y cerca de la base
  Shape_<forma>         vacío con las medidas de la virola en sus propiedades (vr, vh, vBase)

La virola, la yerba y la bombilla las sigue armando la página con esas medidas,
porque la virola lleva el grabado láser en vivo.

Uso:
  blender -b --factory-startup --python blender/mate.py -- public/models/mate.glb
"""
import math
import sys

import bmesh
import bpy
from mathutils import Vector, noise

# Mismos perfiles que src/catalog.ts: (radio, altura)
SHAPES = {
    "imperial": dict(pts=[(0, 0), (0.42, 0), (0.6, 0.06), (0.92, 0.34), (1.1, 0.78), (1.08, 1.22), (0.95, 1.56), (0.84, 1.8)], vr=0.88, vh=0.46, foot=True),
    "camionero": dict(pts=[(0, 0), (0.5, 0), (0.78, 0.08), (1.1, 0.42), (1.22, 0.86), (1.17, 1.24), (1.08, 1.48)], vr=1.12, vh=0.36, foot=False),
    "torpedo": dict(pts=[(0, 0), (0.16, 0.02), (0.5, 0.32), (0.82, 0.84), (0.97, 1.36), (0.94, 1.82), (0.84, 2.1)], vr=0.88, vh=0.42, foot=True),
}

SEG = 96          # divisiones alrededor (con normales suaves no se distingue de 128)
PROFILE = 72      # puntos a lo largo del perfil
FOOT_H = 0.24     # alto del pie antes de escalar


# ---------- utilidades ----------
def catmull(pts, n):
    """Igual que THREE.SplineCurve: Catmull-Rom uniforme por los puntos."""
    out = []
    m = len(pts)
    for k in range(n):
        t = k / (n - 1)
        p = (m - 1) * t
        i = min(int(p), m - 2)
        w = p - i
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[min(i + 1, m - 1)], pts[min(i + 2, m - 1)]

        def cr(a, b, c, d):
            return 0.5 * ((2 * b) + (-a + c) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (-a + 3 * b - 3 * c + d) * w * w * w)

        out.append((cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])))
    return out


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def to_blender(x, y_up, z_three):
    """Coordenadas de three.js (Y arriba) a Blender (Z arriba), para que el glTF las vuelva a dejar igual."""
    return Vector((x, -z_three, y_up))


def lathe(name, profile, displace=None, uv=True):
    """Superficie de revolución como THREE.LatheGeometry (u alrededor, v a lo largo del perfil)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    n = len(profile)
    grid = []
    for i in range(SEG + 1):  # la última columna repite la primera para la costura de UV
        phi = (i % SEG) / SEG * 2 * math.pi
        col = []
        for j, (r, y) in enumerate(profile):
            dx = 0.0
            if displace:
                r, dx = displace(r, y, phi, j)
            x = r * math.sin(phi) + dx
            z = r * math.cos(phi)
            col.append(bm.verts.new(to_blender(x, y, z)))
        grid.append(col)
    bm.verts.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.new("UVMap") if uv else None
    for i in range(SEG):
        for j in range(n - 1):
            vs = (grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
            if len({v.index for v in vs}) < 4 and vs[0].co == vs[3].co:
                pass
            try:
                f = bm.faces.new(vs)
            except ValueError:
                continue
            if uv_layer:
                # three.js usa v = j/(n-1) con texturas flipY; el exportador glTF invierte v, así que acá va al revés
                coords = ((i / SEG, j / (n - 1)), ((i + 1) / SEG, j / (n - 1)), ((i + 1) / SEG, (j + 1) / (n - 1)), (i / SEG, (j + 1) / (n - 1)))
                for loop, (u, v) in zip(f.loops, coords):
                    loop[uv_layer].uv = (u, 1 - v)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    # Normales hacia afuera
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.select_set(False)
    return ob


def radius_at(profile, y):
    """Radio del perfil a cierta altura (primer tramo que la cruza)."""
    for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
        if (y0 - y) * (y1 - y) <= 0 and y1 != y0:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return profile[-1][0]


def stitches(name, rings):
    """Puntadas de hilo redondeadas, inclinadas y apoyadas sobre la curva del mate.
    rings: [(altura, radio, pendiente dr/dy)]"""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    count = 110
    L, W, T = 0.06, 0.022, 0.02  # largo, ancho y grosor del hilo
    a = math.radians(35)
    for (y, r, slope) in rings:
        # Marco local sobre el perfil: "arriba" sigue la pared, "normal" sale de ella
        ul = math.hypot(slope, 1.0)
        up_r, up_y = slope / ul, 1.0 / ul
        n_r, n_y = 1.0 / ul, -slope / ul
        for k in range(count):
            phi = k / count * 2 * math.pi
            sp, cp = math.sin(phi), math.cos(phi)
            res = bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=6, radius=1.0)  # corte de pocos pixeles: 6 lados alcanzan; a lo largo se deja igual
            for v in res["verts"]:
                lx, ly, lz = v.co.x * W / 2, v.co.y * T / 2, v.co.z * L / 2
                tx = lx * math.cos(a) - lz * math.sin(a)
                tz = lx * math.sin(a) + lz * math.cos(a)
                nn = ly + T * 0.42  # apoyada sobre el cuero, apenas hundida
                radial = r + nn * n_r + tz * up_r
                height = y + nn * n_y + tz * up_y
                # ejes en three.js: tangente (cos φ, 0, -sin φ), radial (sin φ, 0, cos φ)
                x = radial * sp + tx * cp
                z = radial * cp - tx * sp
                v.co = to_blender(x, height, z)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


# ---------- escena ----------
bpy.ops.wm.read_factory_settings(use_empty=True)

for key, s in SHAPES.items():
    pts = s["pts"]
    top_r, top_y = pts[-1]
    v_base = top_y - 0.07
    h_orig = v_base + s["vh"]  # altura hasta el borde de la virola
    foot = FOOT_H if s["foot"] else 0.0
    k = h_orig / (h_orig + foot)  # escala para que con pie mida lo mismo
    seed = Vector(({"imperial": 11.0, "camionero": 37.0, "torpedo": 63.0}[key], 3.1, 7.7))

    prof = catmull(pts, PROFILE)
    prof[0] = (0.0001, prof[0][1])
    # Pared interna escondida bajo la virola (igual que en la página)
    inner = [(top_r - 0.05, top_y), (top_r - 0.05, top_y - 0.3), (0.0001, top_y - 0.3)]

    def place(profile):
        return [(r * k, (y + foot) * k) for r, y in profile]

    body_prof = place(prof + inner)

    # Irregularidades suaves: bultos y una leve panza hacia un lado, que se apagan arriba
    def natural(r, y, phi, j):
        if j >= PROFILE:  # pared interna
            return r, 0.0
        yy = y / k - foot
        f = smoothstep(0.0, 0.25, yy) * (1 - smoothstep(top_y * 0.72, top_y * 0.92, yy))
        # Bultos amplios y suaves: la calabaza es natural pero no deforme
        q = Vector((math.cos(phi) * 0.9, math.sin(phi) * 0.9, yy * 1.1)) + seed
        bump = noise.noise(q) * 0.018 + noise.noise(q * 2.3) * 0.004
        lean = 0.012 * math.sin(math.pi * min(1.0, yy / top_y)) * f
        return r * (1 + bump * f), lean

    body = lathe(f"Body_{key}", body_prof)
    natural_body = lathe(f"BodyNatural_{key}", body_prof, displace=natural)

    # Pie de metal: base ancha, cuello angosto y copa que abraza la calabaza
    if s["foot"]:
        cup_y = 0.16
        cup_r = radius_at(prof, cup_y) + 0.035
        base_r = max(0.62, cup_r * 1.05)
        # Base con canto redondeado, moldura, cuello torneado y copa con labio
        base = [(0.0001, 0.0), (base_r - 0.03, 0.0), (base_r, 0.012), (base_r + 0.008, 0.03), (base_r - 0.005, 0.048)]
        neck = catmull([(base_r - 0.005, 0.048), (base_r * 0.8, 0.07), (0.36, 0.1), (0.27, 0.135), (0.245, 0.165),
                        (0.27, 0.19), (0.25, 0.205)], 28)
        cup = catmull([(0.25, 0.205), (cup_r * 0.62, FOOT_H - 0.01), (cup_r * 0.88, FOOT_H + cup_y * 0.45),
                       (cup_r, FOOT_H + cup_y)], 24)
        lip = [(cup_r + 0.018, FOOT_H + cup_y + 0.012), (cup_r + 0.012, FOOT_H + cup_y + 0.026), (cup_r - 0.008, FOOT_H + cup_y + 0.03)]
        fp = base + neck[1:] + cup[1:] + lip
        lathe(f"Foot_{key}", [(r * k, y * k) for r, y in fp], uv=False)

    # Costura: debajo de la virola y cerca de la base
    y_top = v_base - 0.09
    y_bot = 0.2 if not s["foot"] else cup_y + 0.14
    def slope_at(y):
        return (radius_at(prof, y + 0.02) - radius_at(prof, y - 0.02)) / 0.04
    rings = [((y_top + foot) * k, radius_at(prof, y_top) * k, slope_at(y_top)),
             ((y_bot + foot) * k, radius_at(prof, y_bot) * k, slope_at(y_bot))]
    stitches(f"Stitches_{key}", rings)

    # Medidas para la página
    e = bpy.data.objects.new(f"Shape_{key}", None)
    bpy.context.collection.objects.link(e)
    e["vr"] = s["vr"] * k
    e["vh"] = s["vh"] * k
    e["vBase"] = (v_base + foot) * k
    e["scale"] = k
    e["foot"] = foot * k

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "mate.glb"
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_extras=True,
    export_normals=True,
    export_texcoords=True,
    export_materials="NONE",
    export_yup=True,
    export_apply=True,
    # Compresión Draco: la página usa el decodificador de public/draco
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=10,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
print("EXPORTADO", out)

if "--preview" in sys.argv:
    png = sys.argv[sys.argv.index("--preview") + 1]
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 1800, 900
    scene.render.film_transparent = False
    world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.82, 0.86, 0.79, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    gourd = bpy.data.materials.new("gourd"); gourd.use_nodes = True
    b = gourd.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (0.45, 0.24, 0.1, 1); b.inputs["Roughness"].default_value = 0.45
    metal = bpy.data.materials.new("metal"); metal.use_nodes = True
    m = metal.node_tree.nodes["Principled BSDF"]; m.inputs["Base Color"].default_value = (0.8, 0.8, 0.82, 1); m.inputs["Metallic"].default_value = 1; m.inputs["Roughness"].default_value = 0.2
    for i, key in enumerate(SHAPES):
        dx = (i - 1) * 3.0
        for ob in bpy.data.objects:
            if ob.name in (f"BodyNatural_{key}", f"Foot_{key}"):
                ob.location.x += dx
                ob.data.materials.append(metal if ob.name.startswith("Foot") else gourd)
            elif ob.name.endswith(key) or ob.name.startswith("Body_"):
                ob.hide_render = True
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3
    sun.rotation_euler = (math.radians(50), 0, math.radians(30)); bpy.context.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); bpy.context.collection.objects.link(cam)
    cam.location = (0, -16, 1.4); cam.rotation_euler = (math.radians(88), 0, 0); cam.data.lens = 50
    scene.camera = cam
    scene.render.filepath = png
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", png)
