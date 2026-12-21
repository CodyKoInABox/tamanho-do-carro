# Tamanho do Carro

Compare o tamanho dos carros brasileiros visualmente — em escala real, no navegador.

**Demo ao vivo:** [https://codykoinabox.github.io/tamanho-do-carro/](https://codykoinabox.github.io/tamanho-do-carro/)

Inspirado no [carsized.com](https://www.carsized.com), mas focado no mercado brasileiro: clássicos históricos, lançamentos modernos, chineses/EVs, SUVs, picapes e hatchbacks do dia a dia.

## O que você pode fazer

- **162+ carros brasileiros** no catálogo (dimensões oficiais em mm), dos clássicos aos lançamentos recentes
- **Vistas em escala real** — lateral, frontal, traseira e topo
- **Sobreposição** com alinhamento livre para enxergar a diferença de tamanho
- **Fotos reais** da Wikimedia Commons + **Estúdio de foto em escala**
- **Linha comparativa** de até 4 carros, compartilhável por URL e exportável em PNG
- **Simulador de Garagem** — vaga, portas, portão estreito, altura de teto/shopping e baliza na rua
- **Simulador de Lombada & Rampa** — vão livre vs obstáculos brasileiros
- **Porta-malas & Malas** — quanto cabe de verdade
- **Rankings do Brasil**, **Evolução das Gerações** e **Carro Customizado**
- **PWA offline** e **atalhos de teclado** para comparar sem fricção

## Stack

- Vite + React + TypeScript
- Tailwind CSS
- lucide-react
- Vitest + Testing Library

## Desenvolvimento local

```bash
npm install
npm run dev
```

Abra o endereço que o Vite imprimir (geralmente `http://localhost:5173`).

### Scripts

| Comando | Descrição |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run test` | Testes com Vitest |
| `npm run build` | Build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação de tipos (`tsc --noEmit`) |
| `npm run preview` | Preview do build local |

## Contribuindo

Quer incluir um modelo brasileiro ou enviar recortes transparentes em escala real? Veja o **[guia de contribuição](./CONTRIBUTING.md)** (ficha técnica em mm, estrutura `public/cars/<car-id>/`, licenças CC/livres).

## GitHub Pages

O workflow `.github/workflows/deploy.yml` publica o build em Pages a cada push em `main` (e via `workflow_dispatch`).

1. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. O build usa `VITE_BASE_PATH=/tamanho-do-carro/` para servir sob o caminho do projeto.
3. Desenvolvimento local e hosting genérico continuam com `base: '/'` (padrão quando `VITE_BASE_PATH` não está definido).

URL publicada: https://codykoinabox.github.io/tamanho-do-carro/

## Licença

Este projeto está sob a licença [GPL-3.0](./LICENSE).
