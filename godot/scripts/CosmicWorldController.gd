extends Node3D

## Photorealistic Godot 4 Forward+ World + Bidirectional Frame-Accurate Sync
## Mirrors player camera, ocean water level (y=45m), black hole gravitational energy,
## supernova flash, galaxy seed, and voxel/entity state with 32sosayon.com.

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

var _voxel_materials: Dictionary = {}
var _placed_blocks: Dictionary = {}

func _ready() -> void:
	sync_server.state_received.connect(_on_web_state_received)
	_setup_photorealistic_environment()
	_build_ocean_surface()

func _setup_photorealistic_environment() -> void:
	var env := world_env.environment
	if env == null:
		env = Environment.new()
		world_env.environment = env

	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_mat := PhysicalSkyMaterial.new()
	sky_mat.rayleigh_coefficient = 2.2
	sky_mat.mie_coefficient = 0.006
	sky_mat.turbidity = 4.5
	sky_mat.sun_disk_scale = 1.4
	sky_mat.ground_color = Color(0.04, 0.03, 0.06, 1.0)
	sky.sky_material = sky_mat
	env.sky = sky

	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.05
	env.tonemap_white = 6.0
	env.sdfgi_enabled = true
	env.sdfgi_use_occlusion = true
	env.ssao_enabled = true
	env.ssil_enabled = true
	env.ssr_enabled = true
	env.glow_enabled = true
	env.glow_intensity = 0.55
	env.glow_bloom = 0.18
	env.volumetric_fog_enabled = true
	env.volumetric_fog_density = 0.005
	env.volumetric_fog_albedo = Color(0.75, 0.84, 0.96, 1.0)

func _build_ocean_surface() -> void:
	var ocean := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(12000.0, 12000.0)
	ocean.mesh = plane
	ocean.position = Vector3(0.0, 45.0, 0.0)

	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.02, 0.11, 0.22, 1.0)
	mat.roughness = 0.08
	mat.metallic = 0.15
	mat.clearcoat_enabled = true
	mat.clearcoat = 0.9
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
	camera.position = player_pos
	camera.rotation = Vector3(player_pitch, -player_yaw, player_roll)
	camera.fov = lerpf(camera.fov, player_fov, clampf(delta * 8.0, 0.0, 1.0))

	if black_hole_mesh:
		black_hole_mesh.position = black_hole_pos
		black_hole_mesh.rotate_y(delta * (0.35 + black_hole_energy * 1.8 + trip * 0.8))

	if world_env.environment:
		var alt_factor := clampf(1.0 - (player_pos.y - 400.0) / 3600.0, 0.0, 1.0)
		var perceptual := clampf(trip * 0.82 + resonance * 0.18, 0.0, 1.0)
		world_env.environment.volumetric_fog_density = 0.0045 * alt_factor + perceptual * 0.0012
		world_env.environment.volumetric_fog_albedo = Color(
			lerpf(0.72, 0.48, perceptual),
			lerpf(0.82, 0.72, perceptual),
			lerpf(0.94, 1.0, perceptual),
			1.0
		)
		world_env.environment.glow_intensity = lerpf(0.42, 0.92, perceptual)
		world_env.environment.glow_bloom = lerpf(0.12, 0.34, perceptual)
		world_env.environment.tonemap_exposure = lerpf(1.02, 0.92, perceptual) * (1.0 - supernova_flash * 0.08)
		sun_light.light_energy = lerpf(2.35, 1.75, perceptual) + boost * 0.18

	sync_server.broadcast_frame({
		"type": "godot_sync",
		"ack_web_frame": last_web_frame,
		"galaxy_seed": galaxy_seed,
		"black_hole_energy": black_hole_energy,
		"supernova_flash": supernova_flash,
		"renderer": "godot_forward_plus",
		"connected_clients": sync_server.get_connected_count()
	})
