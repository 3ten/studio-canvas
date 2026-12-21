#!/bin/sh
set -eu
mkdir -p releases
for target in "$@"; do
  os=${target%-*}
  arch=${target#*-}
  suffix=''
  if [ "$os" = windows ]; then suffix=.exe; fi
  echo "Building $target"
  GOOS=$os GOARCH=$arch CGO_ENABLED=0 go build -trimpath -ldflags '-s -w' -o "releases/studio-canvas-$target$suffix" .
done
