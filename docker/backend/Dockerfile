# Multi-stage PHP 8.3 container for Keiro Laravel 12 API (non-root)
FROM php:8.3-cli-alpine AS base

RUN apk add --no-cache \
    bash \
    curl \
    git \
    icu-dev \
    libpng-dev \
    libxml2-dev \
    libzip-dev \
    oniguruma-dev \
    postgresql-dev \
    unzip \
    zip \
    && docker-php-ext-install -j"$(nproc)" \
        bcmath \
        gd \
        intl \
        mbstring \
        opcache \
        pcntl \
        pdo_pgsql \
        pgsql \
        xml \
        zip \
    && rm -rf /var/cache/apk/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Create non-root runtime user
ARG UID=1000
ARG GID=1000
RUN addgroup -g "${GID}" keiro \
    && adduser -u "${UID}" -G keiro -s /bin/sh -D keiro

WORKDIR /var/www/html

# Development stage (bind-mounted source code; stays root in dev for Windows/WSL2 bind-mount writability)
FROM base AS dev
COPY docker/backend/php-dev.ini /usr/local/etc/php/conf.d/99-keiro-dev.ini
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fsS http://127.0.0.1:8000/api/v1/health || exit 1
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000", "--no-reload"]

# Production stage (self-contained, optimized)
FROM base AS prod
COPY --chown=keiro:keiro backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader --no-scripts
COPY --chown=keiro:keiro backend/ ./
RUN mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R keiro:keiro storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache
USER keiro
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8000/api/v1/health || exit 1
CMD ["sh", "-c", "php artisan config:cache && php artisan route:cache && php artisan serve --host=0.0.0.0 --port=8000"]
