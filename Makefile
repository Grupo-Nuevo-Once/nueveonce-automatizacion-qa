# Makefile — atajos de la Automatización QA (Nueve Once / SIGNO).
# Multiplataforma: cada target delega en los scripts de npm (que corren igual en
# PowerShell, Git Bash y CI). En Windows necesitas `make` (p. ej. `choco install make`
# o Git Bash); si no lo tienes, usa directamente los `npm run ...` equivalentes.

.DEFAULT_GOAL := help

help: ## Lista los targets disponibles
	@node -e "const fs=require('fs');for(const l of fs.readFileSync('Makefile','utf8').split(/\r?\n/)){const m=l.match(/^([a-zA-Z0-9_-]+):.*?## (.*)$$/);if(m)console.log('  '+m[1].padEnd(14)+m[2]);}"

install: ## Instala dependencias y el navegador de Playwright
	npm install
	npm run install:browsers

test: ## Corre todas las suites (modo visible; staging bloquea headless)
	npm run test:headed

test-headless: ## Corre todas las suites en headless (fallará en staging por el anti-bot)
	npm test

typecheck: ## Verifica tipos de TypeScript sin emitir
	npm run typecheck

platform: ## Levanta el panel web en http://localhost:3100
	npm run platform

report: ## Genera y abre el reporte Allure
	npm run report

sync: ## Empuja la rama actual a los DOS repos (jhonny + jcaballero)
	npm run sync

clean: ## Borra artefactos de corridas (reportes y resultados)
	node -e "const fs=require('fs');for(const d of ['test-results','playwright-report','allure-results','allure-report','blob-report']){fs.rmSync(d,{recursive:true,force:true})}"

.PHONY: help install test test-headless typecheck platform report sync clean
