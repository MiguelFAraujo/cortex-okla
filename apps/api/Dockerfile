# Build stage
FROM golang:1.26-alpine3.23 AS builder

RUN apk add --no-cache git

WORKDIR /app

# Copy go mod files
COPY go.mod go.sum* ./
RUN go mod download

# Copy source
COPY *.go ./
COPY . .

# Build
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o cortex-api .

# Runtime stage
FROM alpine:3.23

RUN apk add --no-cache ca-certificates tzdata python3

ENV TZ=America/Sao_Paulo

WORKDIR /app

# Copy binary from builder
COPY --from=builder /app/cortex-api .
COPY --from=builder /app/memory_v2/engine.py ./memory_v2/engine.py
COPY --from=builder /app/memory_v2/init_memory.py ./memory_v2/init_memory.py

# Create data directory
RUN mkdir -p /data

EXPOSE 8090

CMD ["./cortex-api"]
