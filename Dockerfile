# One public server for the whole game: pages, campus rooms, chat, the Tree and all online sports.
#   docker build -t nita-after-hours .
#   docker run -p 8080:8080 -v nita-data:/data nita-after-hours
# Put it behind HTTPS with WebSocket upgrades on. Run ONE copy: rooms live in memory. The arcade cabinets are not included.
FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 && rm -rf /var/lib/apt/lists/*
WORKDIR /game
RUN npm install --no-save --no-package-lock ws@8
COPY *.py LICENSE THIRD-PARTY-NOTICES.md ./
COPY licenses ./licenses
COPY websockets ./websockets
COPY gate ./gate
COPY basketball_server ./basketball_server
COPY cricket_server ./cricket_server
COPY rackets_server ./rackets_server
COPY site ./site
RUN mkdir /data && chown node /data
USER node
ENV HOST=0.0.0.0 PORT=8080 NITA_TREE_DB=/data/tree.sqlite3 NITA_HOOPS_DB=/data/hoops.sqlite3 NITA_CRICKET_DB=/data/cricket.sqlite3 NITA_RACKETS_DB=/data/rackets.sqlite3
VOLUME /data
EXPOSE 8080
CMD ["python3", "-u", "server.py"]
