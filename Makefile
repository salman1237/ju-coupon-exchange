.PHONY: setup up down test lint typecheck build check clean

setup:
	./init.sh

up:
	docker compose up -d db
	npm run dev --workspace server & \
	npm run dev --workspace client & \
	wait

down:
	docker compose down

test:
	npm run test --workspace server
	npm run test --workspace client

lint:
	npm run lint --workspace server
	npm run lint --workspace client

typecheck:
	npm run typecheck --workspace server
	npm run typecheck --workspace client

build:
	npm run build --workspace server
	npm run build --workspace client

check: lint typecheck test build
	@echo "All checks passed."

clean:
	rm -rf client/dist server/dist client/node_modules server/node_modules node_modules
