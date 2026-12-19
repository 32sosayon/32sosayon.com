extends Node3D

## Photorealistic Godot 4.7 Forward+ World + Blender 5.3 GLB Landmarks + Cinematic Camera
## Synchronizes player camera, ocean water level (y=45m), black hole gravitational energy,
## supernova flash, galaxy seed, and voxel/entity state with 32sosayon.com (ws://127.0.0.1:8766).
## Runs an automatic cinematic orbit flythrough when no web client is actively driving the camera.

const FrameSyncServer = preload("res://scripts/FrameSyncServer.gd")

@onready var sync_server: FrameSyncServer = $FrameSyncServer
@onready var camera: Camera3D = $Camera3D
@onready var sun_light: DirectionalLight3D = $DirectionalLight3D
@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var black_hole_mesh: MeshInstance3D = $BlackHoleNode
@onready var voxel_container: Node3D = $VoxelChunks

var galaxy_seed: int = 1
var black_hole_energy: float = 0.25
var supernova_flash: float = 0.0
var player_pos := Vector3(0.0, 185.0, 0.0)
var player_yaw: float = 0.0
var player_pitch: float = 0.04
var player_roll: float = 0.0
var player_fov: float = 70.0
var boost: float = 0.0
var trip: float = 0.0
var resonance: float = 0.1
var black_hole_pos := Vector3(1100.0, 12600.0, -5200.0)
var last_web_frame: int = -1
var cinematic_mode: bool = true
var _cinematic_time: float = 0.0

var _voxel_materials: Dictionary = {}
var _placed_blocks: Dictionary = {}
var _landmarks_root: Node3D = null
var _monolith_node: Node3D = null
var _portal_node: Node3D = null
var _titans: Array[Node3D] = []

func _ready() -> void:
	sync_server.state_received.connect(_on_web_state_received)
	sync_server.client_connected.connect(_on_client_connected)
	sync_server.client_disconnected.connect(_on_client_disconnected)
	_setup_photorealistic_environment()
	_build_ocean_surface()
	_load_blender_landmarks()

func _on_client_connected(_peer_id: int) -> void:
	cinematic_mode = false

func _on_client_disconnected(_peer_id: int) -> void:
	if sync_server.get_connected_count() == 0:
		cinematic_mode = true

func _load_glb(res_path: String) -> Node3D:
	if not FileAccess.file_exists(res_path):
		return null
	var gltf := GLTFDocument.new()
	var state := GLTFState.new()
	var err := gltf.append_from_file(ProjectSettings.globalize_path(res_path), state)
	if err != OK:
		push_warning("No se pudo cargar GLB %s (err=%d)" % [res_path, err])
		return null
	var root := gltf.generate_scene(state)
	if root is Node3D:
		return root
	return null

func _load_blender_landmarks() -> void:
	_landmarks_root = Node3D.new()
	_landmarks_root.name = "BlenderLandmarks"
	add_child(_landmarks_root)

	_monolith_node = _load_glb("res://assets/models/monolith_32.glb")
	if _monolith_node:
		_monolith_node.position = Vector3(0.0, 45.0, -90.0)
		_monolith_node.scale = Vector3.ONE * 6.5
		_landmarks_root.add_child(_monolith_node)
		print("Godot: cargado monolith_32.glb")

	_portal_node = _load_glb("res://assets/models/portal_ring_32.glb")
	if _portal_node:
		_portal_node.position = Vector3(0.0, 45.0, -34.0)
		_portal_node.scale = Vector3.ONE * 4.5
		_landmarks_root.add_child(_portal_node)
		print("Godot: cargado portal_ring_32.glb")

	for side in [-1.0, 1.0]:
		var titan := _load_glb("res://assets/models/titan_crystal_32.glb")
		if titan:
			titan.position = Vector3(side * 62.0, 52.0, -110.0)
			titan.scale = Vector3.ONE * 5.2
			_landmarks_root.add_child(titan)
			_titans.append(titan)
			print("Godot: cargado titan_crystal_32.glb (side=%s)" % side)

func _setup_photorealistic_environment() -> void:
	var env := world_env.environment
	if env == null:
		env = Environment.new()
		world_env.environment = env

	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := PhysicalSkyMaterial.new()
	sky_mat.rayleigh_coefficient = 2.4
	sky_mat.mie_coefficient = 0.008
	sky_mat.turbidity = 4.2
	sky_mat.sun_disk_scale = 1.6
	sky_mat.ground_color = Color(0.03, 0.02, 0.08, 1.0)
	sky.sky_material = sky_mat
	env.sky = sky

	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.08
	env.tonemap_white = 6.0
	env.sdfgi_enabled = true
	env.sdfgi_use_occlusion = true
	env.ssao_enabled = true
	env.ssil_enabled = true
	env.ssr_enabled = true
	env.glow_enabled = true
	env.glow_intensity = 0.68
	env.glow_bloom = 0.24
	env.volumetric_fog_enabled = true
	env.volumetric_fog_density = 0.0048
	env.volumetric_fog_albedo = Color(0.68, 0.78, 1.0, 1.0)

func _build_ocean_surface() -> void:
	var ocean := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(12000.0, 12000.0)
	ocean.mesh = plane
	ocean.position = Vector3(0.0, 45.0, 0.0)

	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.02, 0.09, 0.22, 1.0)
	mat.roughness = 0.06
	mat.metallic = 0.28
	mat.clearcoat_enabled = true
	mat.clearcoat = 0.95
	ocean.material_override = mat
	add_child(ocean)

func _get_block_material(block_type: int) -> StandardMaterial3D:
	if _voxel_materials.has(block_type):
		return _voxel_materials[block_type]
	var mat := StandardMaterial3D.new()
	match block_type:
		1:
			mat.albedo_color = Color(0.16, 0.17, 0.20)
			mat.roughness = 0.85
		2:
			mat.albedo_color = Color(0.18, 0.30, 0.19)
			mat.roughness = 0.92
		3:
			mat.albedo_color = Color(0.25, 0.85, 1.0)
			mat.roughness = 0.12
			mat.metallic = 0.25
			mat.emission_enabled = true
			mat.emission = Color(0.2, 0.8, 1.0)
			mat.emission_energy_multiplier = 2.4
		_:
			mat.albedo_color = Color(0.6, 0.6, 0.65)
			mat.roughness = 0.7
	_voxel_materials[block_type] = mat
	return mat

func _on_web_state_received(payload: Dictionary) -> void:
	if payload.has("cinematic"):
		cinematic_mode = bool(payload["cinematic"])
	if payload.has("frame"):
		last_web_frame = int(payload["frame"])
	if payload.has("pos") and typeof(payload["pos"]) == TYPE_ARRAY and payload["pos"].size() == 3:
		var p: Array = payload["pos"]
		player_pos = Vector3(float(p[0]), float(p[1]), float(p[2]))
	if payload.has("yaw"):
		player_yaw = float(payload["yaw"])
	if payload.has("pitch"):
		player_pitch = float(payload["pitch"])
	if payload.has("roll"):
		player_roll = float(payload["roll"])
	if payload.has("fov"):
		player_fov = float(payload["fov"])
	if payload.has("boost"):
		boost = float(payload["boost"])
	if payload.has("trip"):
		trip = clampf(float(payload["trip"]), 0.0, 1.0)
	if payload.has("resonance"):
		resonance = clampf(float(payload["resonance"]), 0.0, 1.0)
	if payload.has("galaxySeed"):
		galaxy_seed = int(payload["galaxySeed"])
	if payload.has("blackHolePos") and typeof(payload["blackHolePos"]) == TYPE_ARRAY and payload["blackHolePos"].size() == 3:
		var bp: Array = payload["blackHolePos"]
		black_hole_pos = Vector3(float(bp[0]), float(bp[1]), float(bp[2]))
	if payload.has("blackHoleEnergy"):
		black_hole_energy = float(payload["blackHoleEnergy"])
	if payload.has("supernovaFlash"):
		supernova_flash = float(payload["supernovaFlash"])

	if payload.has("blockEdit") and typeof(payload["blockEdit"]) == TYPE_DICTIONARY:
		_apply_voxel_edit(payload["blockEdit"])

func _apply_voxel_edit(edit: Dictionary) -> void:
	var key := "%d,%d,%d" % [int(edit.get("x", 0)), int(edit.get("y", 0)), int(edit.get("z", 0))]
	var btype := int(edit.get("type", 0))
	if btype == 0:
		if _placed_blocks.has(key):
			_placed_blocks[key].queue_free()
			_placed_blocks.erase(key)
	elif not _placed_blocks.has(key):
		var mi := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(2.0, 2.0, 2.0)
		mi.mesh = bm
		mi.position = Vector3(float(edit["x"]) * 2.0, float(edit["y"]) * 2.0, float(edit["z"]) * 2.0)
		mi.material_override = _get_block_material(btype)
		voxel_container.add_child(mi)
		_placed_blocks[key] = mi

func _process(delta: float) -> void:
	_cinematic_time += delta
	if cinematic_mode:
		var t := _cinematic_time * 0.22
		var focus := Vector3(0.0, 82.0, -86.0)
		camera.position = focus + Vector3(sin(t) * 115.0, 26.0 + sin(t * 2.0) * 14.0, cos(t) * 115.0)
		camera.look_at(focus, Vector3.UP)
		camera.fov = lerpf(camera.fov, 64.0 + sin(t * 3.0) * 4.0, clampf(delta * 4.0, 0.0, 1.0))
	else:
		camera.position = player_pos
		camera.rotation = Vector3(player_pitch, -player_yaw, player_roll)
		camera.fov = lerpf(camera.fov, player_fov, clampf(delta * 8.0, 0.0, 1.0))

	var pulse_speed := 0.45 + resonance * 1.6 + boost * 1.2
	if _monolith_node:
		_monolith_node.rotate_y(delta * 0.18 * pulse_speed)
	if _portal_node:
		_portal_node.position.y = 45.0 + sin(_cinematic_time * 1.4) * 1.8
	for i in range(_titans.size()):
		var titan := _titans[i]
		titan.position.y = 52.0 + sin(_cinematic_time * 1.8 + float(i) * 1.9) * 3.2
		titan.rotate_y(delta * (0.28 if i == 0 else -0.28) * pulse_speed)

	if black_hole_mesh:
		black_hole_mesh.position = black_hole_pos
		black_hole_mesh.rotate_y(delta * (0.35 + black_hole_energy * 1.8 + trip * 0.8))

	if world_env.environment:
		var alt_factor := clampf(1.0 - (camera.position.y - 400.0) / 3600.0, 0.0, 1.0)
		var perceptual := clampf(trip * 0.82 + resonance * 0.18, 0.0, 1.0)
		world_env.environment.volumetric_fog_density = 0.0045 * alt_factor + perceptual * 0.0012
		world_env.environment.volumetric_fog_albedo = Color(
			lerpf(0.72, 0.48, perceptual),
			lerpf(0.82, 0.72, perceptual),
			lerpf(0.94, 1.0, perceptual),
			1.0
		)
		world_env.environment.glow_intensity = lerpf(0.55, 1.05, perceptual)
		world_env.environment.glow_bloom = lerpf(0.18, 0.38, perceptual)
		world_env.environment.tonemap_exposure = lerpf(1.04, 0.94, perceptual) * (1.0 - supernova_flash * 0.08)
		sun_light.light_energy = lerpf(2.35, 1.75, perceptual) + boost * 0.18

	sync_server.broadcast_frame({
		"type": "godot_sync",
		"ack_web_frame": last_web_frame,
		"galaxy_seed": galaxy_seed,
		"black_hole_energy": black_hole_energy,
		"supernova_flash": supernova_flash,
		"cinematic_mode": cinematic_mode,
		"renderer": "godot_forward_plus",
		"landmarks_loaded": _landmarks_root.get_child_count() if _landmarks_root else 0,
		"connected_clients": sync_server.get_connected_count()
	})
