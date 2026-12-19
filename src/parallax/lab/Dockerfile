FROM node:24-alpine
WORKDIR /app
COPY src/checker.ts src/
COPY lab/server.mjs lab/driver.mjs lab/
USER 1000:1000
ENTRYPOINT ["node", "lab/server.mjs"]
