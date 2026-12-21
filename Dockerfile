FROM golang:1.25-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
COPY studio/schema.sql studio/inline.html studio/tools.json studio/app-resource.html ./studio/
COPY studio/static/ ./studio/static/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /studio .
FROM alpine:3.22
RUN adduser -D studio && mkdir /data && chown studio /data
COPY --from=builder /studio /usr/local/bin/studio
USER studio
ENV STUDIO_DATA=/data STUDIO_BIND=0.0.0.0
ENTRYPOINT ["studio"]
