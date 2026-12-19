FROM node:24-alpine
WORKDIR /probe
RUN mkdir live && touch pinned
COPY probe.mjs .
USER 1000:1000
ENTRYPOINT ["node", "probe.mjs"]
