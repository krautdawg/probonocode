FROM node:22-alpine
WORKDIR /app
COPY plugins/pro-bono-code/server/lib plugins/pro-bono-code/server/lib
COPY server server
USER node
ENV PORT=3000
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/healthz || exit 1
CMD ["node", "server/main.mjs"]
