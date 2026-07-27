FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine

WORKDIR /app

ARG SIGHT_WORDS_COMMIT
RUN case "${SIGHT_WORDS_COMMIT}" in \
      [0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]) ;; \
      *) echo "SIGHT_WORDS_COMMIT must be exactly 12 lowercase hexadecimal characters." >&2; exit 65 ;; \
    esac

COPY package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node db ./db
COPY --chown=node:node server ./server
COPY --chown=node:node --from=build /app/dist ./dist

ENV NODE_ENV=production
ENV PORT=4173
ENV SIGHT_WORDS_COMMIT=${SIGHT_WORDS_COMMIT}

LABEL org.opencontainers.image.revision=${SIGHT_WORDS_COMMIT}

EXPOSE 4173

USER node

CMD ["npm", "start"]
