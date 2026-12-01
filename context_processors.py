from .i18n import STRINGS, current_lang


def ui(request):
    lang = current_lang(request)
    ctx = {"t": STRINGS[lang], "lang": lang}
    return ctx
