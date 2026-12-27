"""Run using the local Compose Python service with a dummy frame."""
import json
import os

import cv2
import numpy as np
from websockets.exceptions import InvalidStatus
from websockets.sync.client import connect

url = "ws://py-service:8000/ws/proctoring"
try:
    with connect(url):
        raise AssertionError("Unauthenticated connection accepted")
except InvalidStatus as error:
    assert error.response.status_code == 403

headers = {"Authorization": "Bearer " + os.environ["AI_SERVICE_API_KEY"]}
with connect(url, additional_headers=headers) as socket:
    def receive():
        return json.loads(socket.recv(timeout=10))

    assert receive()["type"] == "connection_ready"
    socket.send(json.dumps({"type": "start_face_monitor"}))
    assert receive()["type"] == "face_monitor_started"
    ok, frame = cv2.imencode(".jpg", np.zeros((320, 320, 3), dtype=np.uint8))
    assert ok
    socket.send(frame.tobytes())
    result = receive()
    if result["type"] == "face_monitor_event":
        result = receive()
    assert result["type"] == "frame_received"
    socket.send(json.dumps({"type": "verify_face"}))
    assert receive()["message"] == "Face verification is not configured"
print("PASS WebSocket authentication, YuNet frame processing and missing reference handling")
