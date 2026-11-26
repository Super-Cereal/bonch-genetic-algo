"""Запуск HTTP API для фронтенда (4/frontend).

    python server.py [--host 127.0.0.1] [--port 8000]

Использует только стандартную библиотеку + numpy (для генетического алгоритма).
"""
import argparse
import os
import sys
from http.server import ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
# Модули генетического алгоритма импортируются как пакеты верхнего уровня (core, resolvers, ...)
sys.path.insert(0, os.path.join(ROOT, "genetic_algorithm"))
sys.path.insert(0, ROOT)

from controllers.timetabling_controller import TimetablingController  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description="API составления расписания")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()

    server = ThreadingHTTPServer((args.host, args.port), TimetablingController)
    print(f"API запущено на http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
