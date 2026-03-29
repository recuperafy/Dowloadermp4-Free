# Usa uma imagem do Python leve
FROM python:3.11-slim

# Instala o FFmpeg (necessário para extrair e converter MP3)
RUN apt-get update && \
    apt-get install -y ffmpeg && \
    rm -rf /var/lib/apt/lists/*

# Define o diretório de trabalho do contêiner
WORKDIR /app

# Copia e instala as dependências
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copia o restante do código
COPY . .

# Expõe a porta que o Render/Railway vai usar (5000)
EXPOSE 5000

# Executa a aplicação usando o Gunicorn (ideal para produção)
# Usando timeout alto (120s) porque o download de mp4 pode demorar.
CMD gunicorn -w 2 -b 0.0.0.0:${PORT:-5000} app:app --timeout 120
