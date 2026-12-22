# Override GO_IMAGE for local builds without a dhi.io login (see .env.example).

# Build stage
ARG GO_IMAGE=golang:1.26-alpine
FROM ${GO_IMAGE} AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build \
    -trimpath \
    -ldflags="-s -w" \
    -o devboard-backend .

# Minimal production runtime
FROM gcr.io/distroless/static-debian13:nonroot

WORKDIR /app

COPY --from=builder --chown=nonroot:nonroot \
    /app/devboard-backend ./devboard-backend

USER nonroot:nonroot

EXPOSE 8080

ENTRYPOINT ["./devboard-backend"]

