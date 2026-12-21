# Tamanho do Carro

Compare o tamanho dos carros brasileiros visualmente.

Aplicação web inspirada no [carsized.com](https://www.carsized.com), focada no mercado brasileiro: escolha modelos e veja comprimento, largura e altura lado a lado.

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
- [ ] Tabela de especificações e checagem de garagem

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

## Licença

Este projeto está sob a licença [GPL-3.0](./LICENSE).
