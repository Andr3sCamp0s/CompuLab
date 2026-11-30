FROM node:24-bookworm-slim

WORKDIR /app

# Instalar las versiones exactas del lockfile, incluyendo las herramientas de pruebas.
COPY package.json package-lock.json ./
RUN npm ci --include=dev --include=optional

# El contexto excluye node_modules y los resultados de compilacion locales.
COPY . .

ENV TZ=America/Costa_Rica
EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
