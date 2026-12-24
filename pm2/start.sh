#!/bin/bash
set -eu
umask 077
cd "$(dirname "$0")"
if [ "$(id -u)" = 0 ]; then echo "Ne pas lancer sous root"; exit 1; fi
export MOVIX_RUN="$(mktemp -d /tmp/movix-tv.XXXXXXXX)"
export PULSE_RUNTIME_PATH="$MOVIX_RUN/pulse"
export PULSE_SERVER="unix:$PULSE_RUNTIME_PATH/native"
export PULSE_SINK=tv
mkdir -m 700 "$PULSE_RUNTIME_PATH"
cleanup(){
 trap - EXIT INT TERM
 if [ -f "$MOVIX_RUN/node.pid" ]; then kill -TERM "$(cat "$MOVIX_RUN/node.pid")" 2>/dev/null || true; fi
 if [ -n "${runner:-}" ]; then wait "$runner" || true; fi
 if [ -n "${audio:-}" ]; then kill "$audio" 2>/dev/null || true; fi
 case "$MOVIX_RUN" in /tmp/movix-tv.????????) rm -rf -- "$MOVIX_RUN";; esac
}
trap cleanup EXIT
trap 'exit 0' TERM INT
pulseaudio -n --daemonize=no --exit-idle-time=-1 --use-pid-file=no --log-target=stderr -L "module-native-protocol-unix socket=$PULSE_RUNTIME_PATH/native" -L "module-null-sink sink_name=tv rate=48000 channels=2" &
audio=$!
for i in {1..50}; do if pactl info >/dev/null 2>&1; then break; fi; sleep .1; done
pactl set-default-sink tv
xvfb-run -a -s '-screen 0 1280x720x24 -nolisten tcp' sh -c 'echo $$ > "$MOVIX_RUN/node.pid"; exec node server.cjs' &
runner=$!
wait "$runner"
