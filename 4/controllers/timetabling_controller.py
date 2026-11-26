"""HTTP-контроллер задачи составления расписания.

    GET  /api/health               — проверка, что сервер запущен
    GET  /api/timetabling/sample   — учебный пример задачи (DTO)
    POST /api/timetabling/solve    — {problem, settings} -> решение
"""
import json
import traceback
from http.server import BaseHTTPRequestHandler

from service import timetabling_service as service


MAX_BODY_BYTES = 2 * 1024 * 1024


class TimetablingController(BaseHTTPRequestHandler):
    server_version = "TimetablingAPI/1.0"

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors_headers()
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/health":
            self._send_json(200, {"status": "ok"})
        elif path == "/api/timetabling/sample":
            self._send_json(200, service.get_sample_problem())
        else:
            self._send_json(404, {"error": f"Не найдено: {path}"})

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path != "/api/timetabling/solve":
            self._send_json(404, {"error": f"Не найдено: {path}"})
            return

        try:
            length = int(self.headers.get("Content-Length", 0))
            if length <= 0 or length > MAX_BODY_BYTES:
                raise service.ValidationError("Пустое или слишком большое тело запроса")
            request = json.loads(self.rfile.read(length).decode("utf-8"))
            self._send_json(200, service.solve(request))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Тело запроса — некорректный JSON"})
        except service.ValidationError as error:
            self._send_json(400, {"error": str(error)})
        except Exception:  # noqa: BLE001 — любая ошибка алгоритма -> 500
            traceback.print_exc()
            self._send_json(500, {"error": "Внутренняя ошибка при составлении расписания"})

    def _cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, status: int, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        print(f"[api] {self.address_string()} {format % args}")
