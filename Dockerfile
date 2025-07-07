# Use an official Python runtime as a parent image
FROM python:3.11-slim-bookworm

# Set the working directory in the container
WORKDIR /app

# Copy the requirements file into the container
COPY requirements.txt .

# Install any needed packages specified in requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

## Download spaCy models
RUN python -m spacy download en_core_web_sm && \
    python -m spacy download de_core_news_sm && \
    python -m spacy download pl_core_news_sm && \
    python -m spacy download ru_core_news_sm && \
    python -m spacy download uk_core_news_sm

### German NER
RUN python -m spacy download de_core_news_lg

# Copy the rest of your application code into the container
# This copies app.py, pages/, posts/, static/, templates/, .env (if you use it)
COPY . .

# Ensure the content folders exist (they might be empty on initial clone)
# This step is mostly defensive, as your app code also creates them
RUN mkdir -p pages posts static templates

# Expose the port that Hypercorn will listen on
EXPOSE 5000

# Command to run the application using Gunicorn with Uvicorn workers
# --workers 3: This is just an example, adjust based on your server's CPU cores (2*CPU + 1 is a common heuristic)
# --bind 0.0.0.0:5000: Binds to all network interfaces on port 5000
# --worker-class uvicorn.workers.UvicornWorker: Specifies Uvicorn as the ASGI worker
# app:app: Refers to the 'app' variable within your 'app.py' file
CMD ["gunicorn", "--workers", "3", "--bind", "0.0.0.0:5000", "--worker-class", "uvicorn.workers.UvicornWorker", "app:app"]
