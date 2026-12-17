# Generate .env file if missing
.env: | .env.example
	command -v openssl >/dev/null || { echo "openssl is required to generate POSTGRES_PASSWORD in .env" >&2; exit 1; }
	sed "s/POSTGRES_PASSWORD_PLACEHOLDER/$$(openssl rand -hex 16)/" .env.example > .env

# Aliases
down: docker.down
up: docker.up

# Stop Docker Compose environment and remove all related containers.
#
# Usage:
#	make docker.down
docker.down: .env
	docker compose down --rmi=local --remove-orphans -v

# Run Docker Compose environment.
#
# Usage:
#	make docker.up [( [background=no]
#	                | background=yes [log=(no|yes)] )]
docker.up: .env docker.down
	docker compose up --build $(if $(filter yes,$(background)),-d --wait,)
ifeq ($(background),yes)
ifeq ($(log),yes)
	docker compose logs -f
endif
endif


# .PHONY section
.PHONY: down up \
        docker.down docker.up
