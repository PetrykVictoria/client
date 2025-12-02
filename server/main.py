from flask import Flask, request, jsonify
from flask_cors import CORS
from google.cloud import language_v1
import logging
import re
import nltk
from nltk.corpus import brown, wordnet as wn
from nltk.stem import WordNetLemmatizer
from spellchecker import SpellChecker
import textstat

# Завантаження потрібних корпусів
nltk.download("brown")
nltk.download("wordnet")
nltk.download("omw-1.4")  # для синонімів
nltk.download("punkt") # для лематизатора
nltk.download("wordnet_ic") # для лематизатора

# Частотні слова з Brown Corpus
frequency_words = set(w.lower() for w in brown.words())
lemmatizer = WordNetLemmatizer()
spell = SpellChecker(language='en')

app = Flask(__name__)
CORS(app)
client = language_v1.LanguageServiceClient()

def suggest_simple_synonym(word):
    """Повертає простий і поширений синонім слова, якщо є."""
    synsets = wn.synsets(word)
    candidates = []
    original_lemma = lemmatizer.lemmatize(word.lower())

    for syn in synsets:
        for lemma in syn.lemmas():
            candidate_word = lemma.name().replace("_", " ")
            if lemmatizer.lemmatize(candidate_word.lower()) == original_lemma:
                continue
            
            if " " in candidate_word:
                continue

            is_common = candidate_word.lower() in frequency_words
            candidates.append({"word": candidate_word, "common": is_common})

    if not candidates:
        return None

    # Сортуємо: спочатку поширені, потім за довжиною
    candidates.sort(key=lambda x: (-x["common"], len(x["word"])))
    
    # Повертаємо найкращий варіант, якщо він не довший за оригінал
    best_candidate = candidates[0]["word"]
    if len(best_candidate) <= len(word):
        return best_candidate
    
    # Якщо всі синоніми довші, повертаємо найкоротший з них
    return candidates[0]["word"]


@app.route("/analyze", methods=["POST"])
def analyze():
    data = request.get_json()
    text = data.get("text", "").strip()

    if not text:
        return jsonify({"error": "Empty text"}), 400

    try:
        document = language_v1.Document(
            content=text,
            type_=language_v1.Document.Type.PLAIN_TEXT,
            language="en"
        )
        syntax = client.analyze_syntax(request={"document": document})

        readability_score = textstat.flesch_reading_ease(text)

        sentences = [s.text.content for s in syntax.sentences if s.text and s.text.content]
        long_sentences = [s for s in sentences if len(s.split()) > 15]

        words = re.findall(r"\b\w+\b", text.lower())

        misspelled_words = list(spell.unknown(words))

        correctly_spelled_words = [w for w in words if w not in misspelled_words]

        complex_words = [w for w in correctly_spelled_words if len(w) > 7 and w not in frequency_words]

        synonyms = {}
        for w in complex_words:
            simple = suggest_simple_synonym(w)
            if simple:
                synonyms[w] = simple
        
        corrections = {w: spell.correction(w) for w in misspelled_words}

        return jsonify({
            "long_sentences": long_sentences,
            "complex_words": complex_words,
            "synonyms": synonyms,
            "misspelled_words": misspelled_words,
            "corrections": corrections,
            "readability_score": readability_score
        })

    except Exception as e:
        logging.error(f"Analysis error: {e}")
        return jsonify({
            "error": "Error analyzing text",
            "details": str(e)
        }), 500

if __name__ == "__main__":
    app.run(debug=True)
