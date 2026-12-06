"""Local speech-to-text with word timestamps (Apple Silicon, mlx-whisper).

Usage: python transcribe.py <media file> [language]
Prints JSON: {"language": "de", "words": [{"w": "Hallo", "s": 0.12, "e": 0.48}, ...]}
"""
import json
import sys

import mlx_whisper

MODEL = "mlx-community/whisper-large-v3-turbo"


def main() -> None:
    path = sys.argv[1]
    language = sys.argv[2] if len(sys.argv) > 2 else "de"
    result = mlx_whisper.transcribe(
        path,
        path_or_hf_repo=MODEL,
        language=language,
        word_timestamps=True,
        condition_on_previous_text=False,
        verbose=None,
    )
    words = []
    for segment in result.get("segments", []):
        for w in segment.get("words", []):
            text = w.get("word", "").strip()
            if text:
                words.append({"w": text, "s": round(float(w["start"]), 3), "e": round(float(w["end"]), 3)})
    json.dump({"language": result.get("language", language), "words": words}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
