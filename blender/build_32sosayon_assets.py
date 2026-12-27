"""
32-SOSAYON · Procedural Blender 5.3 Asset & Cinematic Generator
- Exports 3 lightweight PBR .glb models to godot/assets/models/:
  1. monolith_32.glb       (obsidian monolith + neon torus rings + crown)
  2. portal_ring_32.glb    (neon energy gate + 4 pylons)
  3. titan_crystal_32.glb  (original 3-headed geometric cosmic titan)
- Renders 6 cinematic keyframes (960x540) to the output directory passed via `-- <frames_dir>`.
"""
import math
import os
import sys
import bpy

# Parse args after "--"
argv = sys.argv
extra = argv[argv.index("--") + 1:] if "--" in argv else []
FRAMES_DIR = os.path.abspath(extra[0]) if len(extra) > 0 else os.path.abspath("blender_frames")
MODELS_DIR = os.path.abspath(extra[1]) if len(extra) > 1 else os.path.abspath("godot/assets/models")
os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(MODELS_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, metallic=0.8, roughness=0.22, emit_color=None, emit_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit_color is not None and emit_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emit_color, 1.0)
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emit_color, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat


def add_bevel(obj, width=0.08, segments=2):
    mod = obj.modifiers.new("Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments


def export_selected_glb(filepath, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED: {filepath} ({os.path.getsize(filepath)} bytes)")


def build_monolith(mats, offset=(0, 0, 0)):
    ox, oy, oz = offset
    objs = []

    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.55, depth=9.5, location=(ox, oy, oz + 4.75))
    spire = bpy.context.active_object
    spire.name = "Monolith_Spire"
    spire.scale = (1.0, 0.72, 1.0)
    spire.data.materials.append(mats["obsidian"])
    add_bevel(spire, 0.12, 2)
    objs.append(spire)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.15, location=(ox, oy, oz + 11.4))
    crown = bpy.context.active_object
    crown.name = "Monolith_Crown"
    crown.data.materials.append(mats["cyan"])
    objs.append(crown)

    ring_specs = [
        (3.4, 0.13, (0.35, 0.25, 0.0), mats["cyan"], 6.2),
        (4.35, 0.11, (-0.42, 0.35, 0.5), mats["magenta"], 6.6),
        (5.2, 0.09, (0.18, -0.58, 0.9), mats["gold"], 7.0),
    ]
    for idx, (maj, minr, rot, mat, zpos) in enumerate(ring_specs):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=40, minor_segments=12, major_radius=maj, minor_radius=minr,
            location=(ox, oy, oz + zpos), rotation=rot
        )
        r = bpy.context.active_object
        r.name = f"Monolith_Ring_{idx}"
        r.data.materials.append(mat)
        objs.append(r)

    return objs


def build_portal(mats, offset=(0, 0, 0)):
    ox, oy, oz = offset
    objs = []

    bpy.ops.mesh.primitive_torus_add(
        major_segments=12, minor_segments=12, major_radius=4.8, minor_radius=0.38,
        location=(ox, oy, oz + 5.2), rotation=(math.pi / 2, 0.0, 0.0)
    )
    frame = bpy.context.active_object
    frame.name = "Portal_Outer"
    frame.data.materials.append(mats["obsidian"])
    objs.append(frame)

    bpy.ops.mesh.primitive_torus_add(
        major_segments=40, minor_segments=10, major_radius=4.35, minor_radius=0.14,
        location=(ox, oy, oz + 5.2), rotation=(math.pi / 2, 0.0, 0.0)
    )
    inner = bpy.context.active_object
    inner.name = "Portal_NeonRing"
    inner.data.materials.append(mats["magenta"])
    objs.append(inner)

    bpy.ops.mesh.primitive_torus_add(
        major_segments=40, minor_segments=8, major_radius=3.85, minor_radius=0.07,
        location=(ox, oy, oz + 5.2), rotation=(math.pi / 2, 0.0, 0.0)
    )
    inner2 = bpy.context.active_object
    inner2.name = "Portal_GoldRing"
    inner2.data.materials.append(mats["gold"])
    objs.append(inner2)

    for s in (-1, 1):
        for yoff in (-1.0, 1.0):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(ox + s * 5.2, oy + yoff * 0.9, oz + 2.3))
            p = bpy.context.active_object
            p.name = f"Portal_Pylon_{s}_{int(yoff)}"
            p.scale = (0.55, 0.55, 4.6)
            p.data.materials.append(mats["cyan"] if s > 0 else mats["obsidian"])
            objs.append(p)

    return objs


def build_titan(mats, offset=(0, 0, 0)):
    ox, oy, oz = offset
    objs = []

    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=1.8, radius2=0.95, depth=5.2, location=(ox, oy, oz + 3.2))
    torso = bpy.context.active_object
    torso.name = "Titan_Torso"
    torso.data.materials.append(mats["obsidian"])
    add_bevel(torso, 0.06, 1)
    objs.append(torso)

    heads = [
        ((0.0, 0.0, 6.8), 1.05, mats["cyan"]),
        ((-2.4, -0.35, 5.8), 0.78, mats["magenta"]),
        ((2.4, -0.35, 5.8), 0.78, mats["gold"]),
    ]
    for idx, (loc, rad, mat) in enumerate(heads):
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=1, radius=rad,
            location=(ox + loc[0], oy + loc[1], oz + loc[2])
        )
        hd = bpy.context.active_object
        hd.name = f"Titan_Head_{idx}"
        hd.data.materials.append(mat)
        objs.append(hd)

    bpy.ops.mesh.primitive_torus_add(
        major_segments=36, minor_segments=10, major_radius=3.5, minor_radius=0.1,
        location=(ox, oy, oz + 6.4), rotation=(0.35, 0.0, 0.0)
    )
    halo = bpy.context.active_object
    halo.name = "Titan_Halo"
    halo.data.materials.append(mats["cyan"])
    objs.append(halo)

    return objs


def main():
    clear_scene()
    mats = {
        "obsidian": make_mat("Obsidian32", (0.04, 0.04, 0.08), metallic=0.92, roughness=0.14),
        "cyan": make_mat("NeonCyan32", (0.15, 0.92, 1.0), metallic=0.35, roughness=0.18, emit_color=(0.15, 0.92, 1.0), emit_strength=7.5),
        "magenta": make_mat("NeonMagenta32", (1.0, 0.2, 0.85), metallic=0.35, roughness=0.18, emit_color=(1.0, 0.2, 0.85), emit_strength=7.5),
        "gold": make_mat("NeonGold32", (1.0, 0.82, 0.35), metallic=0.88, roughness=0.16, emit_color=(1.0, 0.78, 0.32), emit_strength=5.5),
        "ocean": make_mat("MirrorOcean32", (0.02, 0.05, 0.12), metallic=0.45, roughness=0.06),
    }

    # Export each model cleanly centered at origin
    m_objs = build_monolith(mats, (0, 0, 0))
    export_selected_glb(os.path.join(MODELS_DIR, "monolith_32.glb"), m_objs)
    for o in m_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    p_objs = build_portal(mats, (0, 0, 0))
    export_selected_glb(os.path.join(MODELS_DIR, "portal_ring_32.glb"), p_objs)
    for o in p_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    t_objs = build_titan(mats, (0, 0, 0))
    export_selected_glb(os.path.join(MODELS_DIR, "titan_crystal_32.glb"), t_objs)
    for o in t_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    # Assemble cinematic concert vista for keyframe renders
    clear_scene()
    mats = {
        "obsidian": make_mat("Obsidian32", (0.04, 0.04, 0.09), metallic=0.92, roughness=0.12),
        "cyan": make_mat("NeonCyan32", (0.15, 0.92, 1.0), metallic=0.25, roughness=0.15, emit_color=(0.15, 0.92, 1.0), emit_strength=9.0),
        "magenta": make_mat("NeonMagenta32", (1.0, 0.18, 0.85), metallic=0.25, roughness=0.15, emit_color=(1.0, 0.18, 0.85), emit_strength=9.0),
        "gold": make_mat("NeonGold32", (1.0, 0.82, 0.35), metallic=0.88, roughness=0.14, emit_color=(1.0, 0.78, 0.32), emit_strength=7.0),
        "ocean": make_mat("MirrorOcean32", (0.02, 0.04, 0.11), metallic=0.55, roughness=0.05),
    }

    bpy.ops.mesh.primitive_plane_add(size=180, location=(0, 0, 0))
    ocean = bpy.context.active_object
    ocean.data.materials.append(mats["ocean"])

    build_portal(mats, (0, -4, 0))
    build_monolith(mats, (0, 12, 0))
    build_titan(mats, (-12, 18, 0))
    build_titan(mats, (12, 18, 0))

    # Neon concert avenue pylons
    for i in range(6):
        y = -18 + i * 7
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(s * 8.5, y, 2.2))
            post = bpy.context.active_object
            post.scale = (0.18, 0.18, 4.4)
            post.data.materials.append(mats["cyan"] if (i + (1 if s > 0 else 0)) % 2 == 0 else mats["magenta"])

    # World background gradient
    world = bpy.data.worlds.new("World32")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.03, 0.015, 0.08, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    # Area lights
    for loc, color, energy, size in [
        ((-10, -6, 12), (0.2, 0.95, 1.0), 1600, 8),
        ((10, 4, 14), (1.0, 0.25, 0.85), 1800, 8),
        ((0, 22, 16), (1.0, 0.8, 0.35), 2200, 10),
    ]:
        bpy.ops.object.light_add(type="AREA", location=loc)
        lt = bpy.context.active_object
        lt.data.color = color
        lt.data.energy = energy
        lt.data.size = size
        lt.rotation_euler = (math.radians(55), 0, math.atan2(-loc[0], -loc[1]))

    # Camera + target empty
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 7, 5.2))
    target = bpy.context.active_object
    bpy.ops.object.camera_add(location=(0, -24, 5.0))
    cam = bpy.context.active_object
    cam.data.lens = 24
    track = cam.constraints.new(type="TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    bpy.context.scene.camera = cam

    # Lightweight Cycles CPU render config (safe on 2.1Gi RAM / headless Linux)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 2
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 2
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"

    shots = [
        (0, (-12, -26, 4.2), (0, 2, 5.0)),
        (1, (0, -20, 3.6), (0, 6, 5.5)),
        (2, (8, -8, 6.2), (0, 12, 6.4)),
        (3, (-7, 2, 8.8), (0, 13, 6.8)),
        (4, (14, 10, 4.8), (0, 14, 5.6)),
        (5, (0, -14, 12.5), (0, 12, 5.0)),
    ]
    for idx, cloc, tloc in shots:
        cam.location = cloc
        target.location = tloc
        out_path = os.path.join(FRAMES_DIR, f"frame_{idx:02d}.png")
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED: {out_path} ({os.path.getsize(out_path)} bytes)")


if __name__ == "__main__":
    main()
