# Tamanho do Carro

Compare o tamanho dos carros brasileiros visualmente.

Aplicação web inspirada no [carsized.com](https://www.carsized.com), focada no mercado brasileiro: escolha modelos e veja comprimento, largura e altura lado a lado.

**Live:** [https://codykoinabox.github.io/tamanho-do-carro/](https://codykoinabox.github.io/tamanho-do-carro/)

## Catálogo

O catálogo curado em `src/data/cars.ts` cobre **130+ modelos** do mercado brasileiro (dimensões oficiais em mm), com destaque para chineses/EVs, SUVs/picapes populares, premium (BMW, Audi, Mercedes, Volvo, Mini) e benchmarks de trade-in (Gol, Fox, Uno, EcoSport, Prisma, Sandero…) — inclusive entradas ausentes ou raras no CarSized.

## Stack

- Vite + React + TypeScript
- Tailwind CSS
- lucide-react
- Vitest + Testing Library

## Funcionalidades (roadmap)

- [x] Scaffold do frontend, tooling e CI
- [x] Catálogo de carros brasileiros (tipos, dados, utilitários)
- [x] Motor de comparação visual (canvas)
- [x] Seleção e overlay de modelos
- [x] Compartilhamento de comparações
- [x] Tabela de especificações e checagem de garagem
- [x] Explorar catálogo (busca, filtros, ordenação e atalhos para comparar)
- [x] Tema claro/escuro e SEO
- [x] Deploy no GitHub Pages
- [x] Pipeline de fotos recortadas em escala real + fallback de silhueta
- [x] Silhuetas SVG proporcionais (entre-eixos / vão livre + arquétipos de carroceria)
- [x] Toggle Visual Auto / Silhueta + atribuição de foto
- [x] Download da comparação (`Baixar PNG` / SVG)
- [x] Guia de contribuição em português
- [x] Minha Garagem (favoritos + histórico recente no localStorage)

## Contribuindo

Quer incluir um modelo brasileiro ou enviar recortes transparentes em escala real? Veja o **[guia de contribuição](./CONTRIBUTING.md)** (ficha técnica em mm, estrutura `public/cars/<car-id>/`, licenças CC/livres).

## Desenvolvimento local

```bash
npm install
npm run dev
```

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação de tipos (`tsc --noEmit`) |
| `npm run test` | Testes com Vitest |
| `npm run build` | Build de produção |

## GitHub Pages

O workflow `.github/workflows/deploy.yml` publica o build em Pages a cada push em `main` (e via `workflow_dispatch`).

1. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. O build usa `VITE_BASE_PATH=/tamanho-do-carro/` para servir sob o caminho do projeto.
3. Desenvolvimento local e hosting genérico continuam com `base: '/'` (padrão quando `VITE_BASE_PATH` não está definido).

URL publicada: https://codykoinabox.github.io/tamanho-do-carro/

## Licença

Este projeto está sob a licença [GPL-3.0](./LICENSE).
