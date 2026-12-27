"""
32-SOSAYON · Unreal Engine 5.4/5.5 Editor Python import scaffold.
Imports Blender-exported GLB assets into /Game/Sosayon32/Models/ and spawns the showcase layout.
NOT executed on the Debian Linux host (UE5 is not installed). Run inside Unreal Editor Python console.
"""
import os

try:
    import unreal
except ImportError as exc:
    raise SystemExit("Ejecuta este script dentro del Editor Python de Unreal Engine 5.") from exc

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MODELS_DIR = os.path.join(REPO_ROOT, "godot", "assets", "models")
DEST_PATH = "/Game/Sosayon32/Models"

ASSETS = [
    ("monolith_32.glb", unreal.Vector(0, 9000, 4500), unreal.Vector(6.5, 6.5, 6.5)),
    ("portal_ring_32.glb", unreal.Vector(0, 3400, 4500), unreal.Vector(4.5, 4.5, 4.5)),
    ("titan_crystal_32.glb", unreal.Vector(-6200, 11000, 5200), unreal.Vector(5.2, 5.2, 5.2)),
]


def import_glb(filepath, dest):
    task = unreal.AssetImportTask()
    task.filename = filepath
    task.destination_path = dest
    task.automated = True
    task.replace_existing = True
    task.save = True
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return task.get_objects()


def main():
    editor_actor = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    for filename, loc, scale in ASSETS:
        src = os.path.join(MODELS_DIR, filename)
        if not os.path.exists(src):
            unreal.log_warning(f"No existe {src}")
            continue
        objs = import_glb(src, DEST_PATH)
        for obj in objs:
            if isinstance(obj, unreal.StaticMesh):
                actor = editor_actor.spawn_actor_from_object(obj, loc)
                if actor:
                    actor.set_actor_scale3d(scale)
                    unreal.log(f"Colocado {filename} -> {actor.get_name()}")


if __name__ == "__main__":
    main()
