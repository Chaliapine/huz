Исходные файлы для python build.py /tmp
* ru.jsonl [Русский Викисловарь, раздел башкирского языка через Kaikki / Wiktextract](https://kaikki.org/ruwiktionary/Башкирский/kaikki.org-dictionary-Башкирский.jsonl), CC BY-SA 4.0, d07dbc5ac1450981e313ddb7895c09fb1df67701dbfe67ed630d7da7e66fa47e
* bashkort.db [Azzi-oo](https://raw.githubusercontent.com/Azzi-oo/bashkirian_dictionary/HEAD/bashkort.db), сверка по таблицам bash_rus и rus_bash, 4e3b0777c88a336e2fc73709aa666d7912f888c3795977aa39eab9be37c86c92
* corpus [Mozilla Common Voice](https://raw.githubusercontent.com/common-voice/common-voice/main/server/data/ba/sentence-collector.txt), d7cbdb6b38d7c88ca9593df8404bc3b6011b74bff13ce4c2c06ec3a4872e22cb

Выбраны отдельные значения. В lessons.txt пояснения и примеры составлены для обучения. При обновлении входных файлов нужно проверить изменения и кредитование. Карточки и извлечённые статьи Викисловаря доступны по CC BY-SA 4.0. Для русско-башкирской базы отдельная лицензия не указана, сама база не распространяется.

## Расширенная колода
* freq [Hermit Dave, FrequencyWords, OpenSubtitles 2018, 50 000 русских форм](https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/ru/ru_50k.txt), CC BY-SA 4.0, 6095f507cc167488ec66ada5a85ac50433503a08ad24a07c6eabdf54352c4e7f
* В expansion.txt добавлены отобранные значения, краткие учебные пояснения и пары предложений. Поле cv указывает, что оба примера есть в корпусе Common Voice. В других случаях примеры учебные. Нужна проверка носителем языка, особенно в случаях омонимии.
* Ранжирование учитывает ln(1 + частота), делённый на ln(1 + максимум) отдельно для каждого языка. Смешиваем 65% башкирской и 35% русской оценки при наличии первого русского эквивалента в списке. Иначе используем только башкирскую. Итог нормирован по максимуму колоды. Русские ё и е объединены.
* Идентификатором служит башкирское слово. Для миграции из первой версии используется признак legacy. Слова из прежней колоды, отсутствующие в очереди, остаются изученными.
