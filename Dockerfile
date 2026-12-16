# ─────────────────────────────────────────────────────────────────────────────
# Сборка сайта в standalone-образ.
#
# ⚠️ Главное про переменные: NEXT_PUBLIC_SERVER_URL и ALLOW_INDEX нужны НА СБОРКЕ,
# а не только на запуске. Из первой считаются canonical, og:url, sitemap и
# JSON-LD; вторая печётся в robots.txt и в заголовок X-Robots-Tag. Передать их
# только через environment в compose недостаточно — образ уже будет собран с
# localhost и с закрытой индексацией.
# ─────────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_SERVER_URL
ARG ALLOW_INDEX=""
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
ENV ALLOW_INDEX=${ALLOW_INDEX}
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -g 1001 -S nodejs && adduser -u 1001 -S nextjs -G nodejs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Контент и настройки кладём и в образ: страницы уже отрисованы на сборке, но
# без этих каталогов не работают ручные пересборки внутри контейнера и падает
# любая страница, которую позже сделают динамической.
COPY --from=builder --chown=nextjs:nodejs /app/content ./content
COPY --from=builder --chown=nextjs:nodejs /app/data ./data
RUN test ! -e /app/.git && test -z "$(find /app -maxdepth 1 -name '.env*' -print)"

# Журнал заявок пишется сюда. В compose на этот путь вешается том, иначе
# заявки исчезнут вместе с контейнером при первом же обновлении.
RUN mkdir -p /app/data/leads && chown -R nextjs:nodejs /app/data

USER nextjs
EXPOSE 3000

# Проверка живости без curl (его в alpine нет) — обычным node.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
