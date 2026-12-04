FROM python:3.13-slim

WORKDIR /code

# Install pinned dependencies first so this layer is cached across code changes.
COPY requirements.txt /code/
RUN pip install --no-cache-dir -r requirements.txt

COPY . /code/

ENV SQLALCHEMY_DATABASE_URL="sqlite:////code/sql_app.db" \
    PYTHONPATH="/code"

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
