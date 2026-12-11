#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
MODE="${1:-dev}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "Stopping Devs & Bugs services..."
  if [[ -n "$FRONTEND_PID" ]] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
  if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    pkill -P "$BACKEND_PID" 2>/dev/null || true
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
  echo "Stopped."
}

trap cleanup EXIT INT TERM

if ! command -v java >/dev/null 2>&1; then
  echo "Error: Java 21 is required to run the Spring Boot backend."
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: Python 3 is required to serve the static frontend."
  exit 1
fi

MVN_BIN=""
if command -v mvn >/dev/null 2>&1; then
  MVN_BIN="$(command -v mvn)"
elif [[ -x "$BACKEND_DIR/mvnw" ]]; then
  MVN_BIN="$BACKEND_DIR/mvnw"
else
  FOUND_MVN="$(find "$HOME/.m2/wrapper/dists" -maxdepth 4 -type f -name mvn 2>/dev/null | head -n 1 || true)"
  if [[ -n "$FOUND_MVN" && -x "$FOUND_MVN" ]]; then
    MVN_BIN="$FOUND_MVN"
  fi
fi

if [[ -z "$MVN_BIN" ]]; then
  echo "Error: Maven (mvn) is required to build and run the Spring Boot backend."
  exit 1
fi

if [[ ! -f "$BACKEND_DIR/.env" && -f "$BACKEND_DIR/.env.example" ]]; then
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
  echo "Created backend/.env from backend/.env.example"
fi

if [[ -f "$BACKEND_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "$BACKEND_DIR/.env"
  set +a
fi

SERVER_PORT="${SERVER_PORT:-8080}"

SPRING_PROFILE_ARG=""
if ! (echo > /dev/tcp/127.0.0.1/3306) >/dev/null 2>&1; then
  echo "MySQL is not listening on localhost:3306; starting Spring Boot with local H2 MySQL-mode profile."
  SPRING_PROFILE_ARG="-Dspring-boot.run.profiles=local"
fi

MVN_FLAGS="-Daether.syncContext.named.factory=noop"
if [[ -d "$HOME/.m2/repository/org/springframework/boot/spring-boot-starter-parent/3.3.5" ]]; then
  MVN_FLAGS="$MVN_FLAGS -o"
fi

if [[ "$MODE" == "--prod" ]]; then
  echo "Building Spring Boot backend jar..."
  (cd "$BACKEND_DIR" && "$MVN_BIN" $MVN_FLAGS package -DskipTests)
  JAR_PATH="$(find "$BACKEND_DIR/target" -maxdepth 1 -type f -name "*.jar" ! -name "*.original" | head -n 1)"
  if [[ -z "$JAR_PATH" ]]; then
    echo "Error: Built jar not found in backend/target."
    exit 1
  fi
  echo "Starting Spring Boot backend on http://localhost:$SERVER_PORT ..."
  if [[ -n "$SPRING_PROFILE_ARG" ]]; then
    (cd "$BACKEND_DIR" && java -jar "$JAR_PATH" --spring.profiles.active=local) &
  else
    (cd "$BACKEND_DIR" && java -jar "$JAR_PATH") &
  fi
  BACKEND_PID=$!
else
  echo "Starting Spring Boot backend on http://localhost:$SERVER_PORT ..."
  (cd "$BACKEND_DIR" && "$MVN_BIN" $MVN_FLAGS spring-boot:run $SPRING_PROFILE_ARG) &
  BACKEND_PID=$!
fi

echo "Waiting for backend health check..."
READY=0
for _ in $(seq 1 45); do
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "Error: Spring Boot backend exited unexpectedly."
    exit 1
  fi
  if curl -fsS "http://localhost:$SERVER_PORT/api/health" >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 1
done

if [[ "$READY" -ne 1 ]]; then
  echo "Error: Spring Boot backend did not become ready on port $SERVER_PORT."
  exit 1
fi

echo "Starting static frontend server on http://localhost:$FRONTEND_PORT ..."
python3 -m http.server "$FRONTEND_PORT" --bind 0.0.0.0 --directory "$FRONTEND_DIR" &
FRONTEND_PID=$!

echo ""
echo "Devs & Bugs is running:"
echo "  Frontend: http://localhost:$FRONTEND_PORT/login.html"
echo "  Backend:  http://localhost:$SERVER_PORT/api/health"
echo "Press Ctrl+C to stop both servers."

wait "$BACKEND_PID" "$FRONTEND_PID"
