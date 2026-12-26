# Multi-stage production build for Sunshine Classes ERP on Railway
# Stage 1: Build client and server bundles
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package dependency manifests
COPY package*.json ./

# Install dependencies (fallback to npm install --legacy-peer-deps if lockfile differences exist)
RUN npm ci || npm install --legacy-peer-deps

# Copy entire source tree
COPY . .

# Public client-side build configuration only (never pass service-role, SMTP, OAuth, or JWT secrets as ARGs)
ARG VITE_APP_ENV=production
ARG VITE_SITE_URL=https://sunshineclasses.net
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_ANON_KEY=""
ARG VITE_STAGING_SUPABASE_URL=""
ARG VITE_STAGING_SUPABASE_ANON_KEY=""
ARG VITE_GOOGLE_MAPS_API_KEY=""
ARG VITE_GA_MEASUREMENT_ID=""
ARG VITE_GTM_ID=""

ENV VITE_APP_ENV=$VITE_APP_ENV \
    VITE_SITE_URL=$VITE_SITE_URL \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_STAGING_SUPABASE_URL=$VITE_STAGING_SUPABASE_URL \
    VITE_STAGING_SUPABASE_ANON_KEY=$VITE_STAGING_SUPABASE_ANON_KEY \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY \
    VITE_GA_MEASUREMENT_ID=$VITE_GA_MEASUREMENT_ID \
    VITE_GTM_ID=$VITE_GTM_ID

# Build Vite client assets + compiled backend (dist/server.cjs)
RUN npm run build

# Stage 2: Production runtime image
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy package files and install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev --legacy-peer-deps

# Copy built distribution files from builder stage
COPY --from=builder /app/dist ./dist

# Ensure non-public private data directory exists and copy non-PII public study material catalog for SSR/sitemap
RUN mkdir -p /app/data_private/data_store
COPY --from=builder /app/data_private/data_store/study_materials.json /app/data_private/data_store/study_materials.json

# Expose default container port (Railway will dynamically bind PORT at runtime)
EXPOSE 3000

# Start compiled CommonJS full-stack server
CMD ["node", "dist/server.cjs"]

