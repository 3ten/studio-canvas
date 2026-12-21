"""Install Studio Canvas locally. Never copy or replace a user's data."""
import argparse
import shutil
import sys
from pathlib import Path

FILES = (
    "server.py", "bridge.py", "inline.py", "README.md", "Start.command",
    "static/app.js", "static/canvas.js", "static/index.html", "static/style.css",
    "test_server.py", "test_bridge.py", "VERSION", ".gitignore",
)


def main():
    if sys.version_info < (3, 9):
        raise SystemExit("Требуется Python 3.9 или новее")
    parser = argparse.ArgumentParser()
    parser.add_argument("--dest", type=Path, default=Path.home() / ".studio-canvas")
    args = parser.parse_args()
    source = Path(__file__).resolve().parent
    dest = args.dest.expanduser().resolve()
    if dest.exists():
        raise SystemExit(f"Папка уже существует, файлы не изменены. Укажите другой путь через --dest.\n{dest}")
    for file in FILES:
        if not (source / file).is_file():
            raise SystemExit(f"В архиве отсутствует {file}")
    dest.mkdir(mode=0o700, parents=True)
    (dest / "static").mkdir()
    for file in FILES:
        shutil.copy2(source / file, dest / file)
    license_path = source / "LICENSE" if (source / "LICENSE").exists() else source.parent / "LICENSE"
    shutil.copy2(license_path, dest / "LICENSE")
    (dest / "Start.command").chmod(0o755)
    print(f"Мастерская {(dest / 'VERSION').read_text().strip()} установлена в {dest}")
    print(f'Запуск приложения: "{sys.executable}" "{dest / "server.py"}"')
    print("Откройте http://127.0.0.1:8765")
    print("Для подключения к T3 Code отправьте агенту следующий текст.")
    print(f"""
Подключи Мастерскую к текущему проекту T3 через t3_mcp_server_update с projectId.
Используй имя studio_canvas, command {sys.executable} и пять отдельных аргументов
[{dest / 'bridge.py'}, environmentId, projectId, название проекта, workspaceRoot].
Возьми реальные значения из t3_environment_read и t3_project_list.
Не заменяй существующую запись с другим путём. Проверь через t3_mcp_servers_read.
Для макетов используй canvas_read и canvas_add_frame, для скриншотов canvas_screenshot.
Показывай результат через canvas_render, html_preview и html_render.
""")


if __name__ == "__main__":
    main()
