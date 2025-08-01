import logging
import spacy
from spacy.language import Language
from spacy_langdetect import LanguageDetector
from textblob import TextBlob
from collections import Counter
from config import Config

logger = logging.getLogger(__name__)

class NLP_Service:
    """
        A class for performing various Natural Language Processing (NLP) tasks
        including language detection, keyword extraction, and Named Entity Recognition (NER).
    """

    # Class-level cache for SpaCy models to prevent redundant loading
    _nlp_model_cache = {}
    _detection_nlp = None

    @classmethod
    def _get_detection_pipeline(cls):
        """Initializes and returns a cached SpaCy pipeline for language detection."""
        if cls._detection_nlp is None:
            # Register the language detector factory
            if "language_detector" not in Language.factories:
                @Language.factory("language_detector")
                def create_language_detector(nlp, name):
                    return LanguageDetector()

            cls._detection_nlp = spacy.blank("en")
            cls._detection_nlp.add_pipe("sentencizer")
            cls._detection_nlp.add_pipe("language_detector", last=True)
            logger.info("SpaCy language detection pipeline initialized.")

        return cls._detection_nlp

    @classmethod
    def _get_language_specific_nlp(cls, lang_code: str):
        """
        Loads and caches a SpaCy model based on the detected language code.

        Args:
            lang_code: The two-letter language code (e.g., 'en', 'es').

        Returns:
            The loaded SpaCy Language model, or None if not found.
        """
        model_name = Config.LANG_MODEL_MAP.get(lang_code)

        if not model_name:
            logger.warning(f"No specific spaCy model mapped for language code: '{lang_code}'. Skipping NER.")
            return None

        if model_name in cls._nlp_model_cache:
            return cls._nlp_model_cache[model_name]

        logger.info(f"Attempting to load spaCy model: '{model_name}' for language: '{lang_code}'...")

        try:
            # Disable unnecessary components to improve performance
            disabled_pipes = ["tok2vec", "tagger", "parser", "attribute_ruler", "lemmatizer"]
            nlp_model = spacy.load(model_name, disable=disabled_pipes)
            cls._nlp_model_cache[model_name] = nlp_model
            logger.info(f"Successfully loaded and cached '{model_name}'.")
            return nlp_model
        except OSError:
            logger.error(f"Error: SpaCy model '{model_name}' not found. Please download it using: 'python -m spacy download {model_name}'")
            return None
        except Exception as e:
            logger.error(f"An unexpected error occurred while loading spaCy model '{model_name}': {e}")
            return None

    @staticmethod
    def analyze_text_for_keywords(text_content: str, num_keywords: int = 42) -> list[str]:
        """
        Extracts the most frequent noun phrases from text using TextBlob.

        Args:
            text_content: The input text to analyze.
            num_keywords: The number of top keywords to return.

        Returns:
            A list of the top noun phrases. Returns an empty list if analysis is disabled
            or if no text is provided.
        """
        if not Config.ANALYZE_WITH_TEXTBLOB or not text_content:
            return []

        # TextBlob is a simple, effective library for this task.
        blob = TextBlob(text_content)
        noun_phrases = blob.noun_phrases

        logger.info(f"Extracted {len(noun_phrases)} noun phrases.")

        # Count frequencies and get the most common ones
        phrase_counts = Counter(noun_phrases)
        top_n_phrases = [phrase for phrase, _ in phrase_counts.most_common(num_keywords)]

        return top_n_phrases

    @staticmethod
    def analyze_text_for_entities(text: str) -> tuple[set, set, set, set]:
        """
        Performs language detection and Named Entity Recognition (NER) on the given text.

        The function first detects the language, then loads a language-specific
        SpaCy model to extract entities like persons, locations, and organizations.

        Args:
            text: The text content to analyze.

        Returns:
            A tuple of four sets: (persons, locations, organizations, norps).
            Returns empty sets if no model is available for the detected language.
        """
        if not text:
            return set(), set(), set(), set()

        # Step 1: Detect language using the dedicated pipeline
        detection_doc = NLP_Service._get_detection_pipeline()(text)
        lang_code = detection_doc._.language.get("language", "unknown")
        logger.info(f"Detected language: '{lang_code}' with confidence {detection_doc._.language.get('score', 0):.2f}")

        # Step 2: Get the appropriate SpaCy model for the detected language
        nlp_model = NLP_Service._get_language_specific_nlp(lang_code)

        if nlp_model is None:
            return set(), set(), set(), set()

        # Step 3: Perform NER with the loaded model
        doc = nlp_model(text)
        persons, locations, organizations, norps = set(), set(), set(), set()

        # Iterate through the recognized entities and sort them by label
        for ent in doc.ents:
            if ent.label_ == "PERSON":
                persons.add(ent.text)
            elif ent.label_ in ["GPE", "LOC"]:
                locations.add(ent.text)
            elif ent.label_ == "ORG":
                organizations.add(ent.text)
            elif ent.label_ == "NORP":
                norps.add(ent.text)

        logger.info(f"Entities found: Persons={len(persons)}, Locations={len(locations)}, Organizations={len(organizations)}, NORPs={len(norps)}")

        return persons, locations, organizations, norps
