extends Node

# Loaded only into a disposable game copy. Read this process's viewport.
var capturing := false
var started := Time.get_ticks_msec()

func _process(_delta: float) -> void:
	if Time.get_ticks_msec() - started > 60000:
		get_tree().quit(2)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if not capturing and Match.players.size() == 2:
		capturing = true
		check_windows()

func read_text(node: Node, labels: Array) -> void:
	if node is Control and node.is_visible_in_tree() and node.get_global_rect().intersects(get_viewport().get_visible_rect()):
		if node is Label or node is Button or node is RichTextLabel:
			var value := str(node.text).strip_edges()
			if not value.is_empty() and labels.size() < 32:
				labels.append(value.left(160))
	for child in node.get_children():
		read_text(child, labels)

func escape_key() -> void:
	for down in [true, false]:
		var event := InputEventKey.new()
		event.physical_keycode = KEY_ESCAPE
		event.keycode = KEY_ESCAPE
		event.pressed = down
		Input.parse_input_event(event)

func check_windows() -> void:
	await get_tree().create_timer(1.5).timeout
	for step in ["play", "pause", "resume"]:
		if step != "play":
			escape_key()
		await get_tree().create_timer(0.55).timeout
		await RenderingServer.frame_post_draw
		var frame := get_viewport().get_texture().get_image()
		var labels := []
		read_text(get_tree().current_scene, labels)
		var filename: String = OS.get_environment("DRYDOCK_CAPTURE") + "-" + step + ".png"
		if frame.save_png(filename) != OK:
			get_tree().quit(3)
			return
		var colors := {}
		for x in range(0, frame.get_width(), 24):
			for y in range(0, frame.get_height(), 24):
				colors[frame.get_pixel(x,y).to_html()] = true
		print("DRYDOCK_VIEW ", JSON.stringify({"step":step,"players":Match.players.size(),"labels":labels,"colors":colors.size(),"peer":multiplayer.get_unique_id()}))
