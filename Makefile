# ─── FIFA Simulator Build System ────────────────────────────────────────────
# Requires: emscripten (emcc), python3 (for local dev server)

EMCC       = emcc
SRC        = src/cpp/simulation.cpp src/cpp/teams.cpp
OUT        = wasm/simulation.js
OUT_WASM   = wasm/simulation.wasm
FLAGS      = -O3 -std=c++17
EXPORTS    = '["_malloc","_free","cwrap","ccall"]'

# Emscripten WASM build
wasm: $(SRC)
	mkdir -p wasm
	$(EMCC) $(FLAGS) $(SRC) \
		-s WASM=1 \
		-s MODULARIZE=1 \
		-s EXPORT_NAME="SimulationModule" \
		-s EXPORTED_RUNTIME_METHODS='["cwrap","ccall","UTF8ToString","stringToUTF8"]' \
		-s ALLOW_MEMORY_GROWTH=1 \
		-s NO_EXIT_RUNTIME=1 \
		--bind \
		-o $(OUT)
	@echo "✅ WASM build complete: $(OUT_WASM)"

# Native binary for testing
native: $(SRC)
	g++ $(FLAGS) $(SRC) -o ./sim_test
	@echo "✅ Native build: ./sim_test"

# Start dev server
serve:
	@echo "🌐 Starting dev server at http://localhost:8080"
	python3 -m http.server 8080

# Clean
clean:
	rm -f wasm/simulation.js wasm/simulation.wasm sim_test

.PHONY: wasm native serve clean
