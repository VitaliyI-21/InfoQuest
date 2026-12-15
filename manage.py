#!/usr/bin/env python
"""Утиліта командного рядка Django для проєкту ІнфоКвест."""
import os
import sys


def main():
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "infoquest.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Не вдалося імпортувати Django. Перевірте, що його встановлено "
            "(pip install -r requirements.txt) і що активовано віртуальне середовище."
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
