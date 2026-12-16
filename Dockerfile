FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --chown=node:node package.json ./
COPY --chown=node:node src/ ./src/
ENV HOST=0.0.0.0 PORT=8080 DB_FILE=/data/estimates.db
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=4s CMD ["node","-e","fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","src/server.js"]
