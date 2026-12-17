extends Node
class_name FrameSyncServer

## Bidirectional frame-by-frame WebSocket bridge (ws://127.0.0.1:8766)
## Synchronizes Godot 4 Forward+ state with the 32sosayon.com WebGL2 client.

signal client_connected(peer_id: int)
signal client_disconnected(peer_id: int)
signal state_received(payload: Dictionary)

@export var port: int = 8766

var _tcp_server := TCPServer.new()
var _peers: Dictionary = {} # id -> { "ws": WebSocketPeer, "handshaking": bool }
var _next_id: int = 1
var frame_index: int = 0

func _ready() -> void:
	var err := _tcp_server.listen(port, "127.0.0.1")
	if err != OK:
		push_warning("FrameSyncServer: no pudo abrir puerto %d (err=%d)" % [port, err])
	else:
		print("FrameSyncServer escuchando en ws://127.0.0.1:%d" % port)

func _process(_delta: float) -> void:
	frame_index += 1
	while _tcp_server.is_connection_available():
		var tcp := _tcp_server.take_connection()
		if tcp:
			var ws := WebSocketPeer.new()
			ws.accept_stream(tcp)
			var pid := _next_id
			_next_id += 1
			_peers[pid] = ws
			print("FrameSyncServer: nuevo cliente WebSocket #%d" % pid)
			emit_signal("client_connected", pid)

	var dead_ids: Array[int] = []
	for pid in _peers.keys():
		var ws: WebSocketPeer = _peers[pid]
		ws.poll()
		var state := ws.get_ready_state()
		if state == WebSocketPeer.STATE_OPEN:
			while ws.get_available_packet_count() > 0:
				var raw := ws.get_packet().get_string_from_utf8()
				var parsed = JSON.parse_string(raw)
				if typeof(parsed) == TYPE_DICTIONARY:
					emit_signal("state_received", parsed)
		elif state == WebSocketPeer.STATE_CLOSED:
			dead_ids.append(pid)

	for pid in dead_ids:
		_peers.erase(pid)
		emit_signal("client_disconnected", pid)

func broadcast_frame(state_dict: Dictionary) -> void:
	if _peers.is_empty():
		return
	state_dict["godot_frame"] = frame_index
	var json_str := JSON.stringify(state_dict)
	for pid in _peers.keys():
		var ws: WebSocketPeer = _peers[pid]
		if ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
			ws.send_text(json_str)

func get_connected_count() -> int:
	var count := 0
	for ws: WebSocketPeer in _peers.values():
		if ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
			count += 1
	return count
