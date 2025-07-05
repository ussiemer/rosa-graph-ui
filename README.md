# rosa-textblob-graph
A force-graph visualizing interconnections between noun phrases in Rosa Luxemburg's works. It will recognize named entities (e.g. person, location) from any text source, too. Just drop files into the text folder.

⚠️ Still in early alpha stage

## Text content
All Rosa texts are translations from [marxists.org](https://marxists.org/) - All rights reserved.

## Using
- quart
- markdown
- textblob
- spacy

## Download spaCy modelss
```
python -m spacy download en_core_web_sm
python -m spacy download de_core_news_sm
python -m spacy download pl_core_news_sm
python -m spacy download ru_core_news_sm
python -m spacy download uk_core_news_sm
```

### German NER
```python -m spacy download de_core_news_lg  # Or _md or _sm```

## Create .env file
```
BASE_URL=localhost
APP_NAME=rosa-graph
APP_DESCRIPTION=A forced graph that shows the lemma connections in works of Rosa Luxemburg
CONTACT_MAIL=
COMPANY_NAME=
STREET_ADDRESS=
CITY=
ZIP_CODE=
COUNTRY=
LEGAL_NAME=
HEADER_IMAGE=static/header.png
FOOTER_IMPRINT=rosa-graph
CODEBERG_USERNAME=
CODEBERG_URL=h
KEYWORDS=77
GEOCODE_API_KEY=
```

You will need an api key from https://geocode.maps.co/

## Create virtual environment
```
    cd /path/to/your/app
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
```

## Or you can just use the docker container
```
sudo docker run -p 5000:5000 -e BASE_URL="http://localhost:5000" -e APP_NAME="your app name" --name container-name name
```

# Licenses


