.PHONY: run test docker-up docker-test

run:
	pnpm start:dev

test:
	pnpm test

docker-up:
	docker compose up --build

docker-test:
	docker compose run --rm app pnpm test
