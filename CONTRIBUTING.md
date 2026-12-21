# Guia de contribuição — Tamanho do Carro

Obrigado por ajudar a expandir o catálogo brasileiro e as fotos em escala real.

Este projeto compara modelos **com dimensões oficiais em milímetros**. Toda contribuição de dados ou de recortes fotográficos deve preservar essa precisão.

## Como adicionar um carro brasileiro

1. Abra `src/data/cars.ts` e adicione um objeto `CarModel` com `id` estável em kebab-case (`marca-modelo`), por exemplo `byd-dolphin-mini`.
2. Preencha marca, modelo, geração, anos, `bodyType`, `segment`, `powertrain` e os flags `popularInBrazil` / `missingOnCarsized`.
3. Informe as dimensões da **ficha técnica oficial do mercado brasileiro** (site da montadora, manual do proprietário ou homologação):
   - `lengthMm`, `widthMm`, `heightMm`, `wheelbaseMm` (obrigatórios)
   - `widthWithMirrorsMm`, `groundClearanceMm`, `trunkLiters`, `curbWeightKg`, `tireDiameterMm` (quando disponíveis)
4. Ajuste `visual` (`hoodRatio`, `cabinRatio`, `trunkRatio`, `roofSlope`, `defaultColor`) para a silhueta SVG proporcional.
5. Se houver recortes fotográficos, aponte `sideImageUrl` / `frontImageUrl` / `rearImageUrl` para arquivos em `public/cars/<car-id>/` (veja abaixo) e preencha `photoAttribution`, `photoLicense` e `photoSourceUrl`.
6. Rode `npm run test`, `npm run lint` e `npm run typecheck` antes do pull request.

## Fotos recortadas em escala real (`public/cars`)

Estrutura esperada:

```text
public/cars/<car-id>/
  side.webp
  front.webp
  rear.webp
```

No catálogo, use caminhos relativos ao site (sem `public/`):

```ts
visual: {
  // ...
  sideImageUrl: 'cars/renault-kwid/side.webp',
  frontImageUrl: 'cars/renault-kwid/front.webp',
  rearImageUrl: 'cars/renault-kwid/rear.webp',
  flipSideHorizontal: false, // true se a foto apontar para a direita
  photoAttribution: 'Nome do autor',
  photoLicense: 'CC-BY-4.0',
  photoSourceUrl: 'https://…',
}
```

`src/lib/assetUrl.ts` resolve esses caminhos com `import.meta.env.BASE_URL`, então os mesmos arquivos funcionam em `/` (dev) e em `/tamanho-do-carro/` (GitHub Pages). URLs `https://` passam direto.

### Enquadramento (obrigatório para escala 1:1)

- Use lente teleobjetiva / perspectiva o mais ortográfica possível (evitar grande-angular).
- Vista lateral: carro de perfil; vistas frontal/traseira: ortogonais.
- **Crop apertado**: do para-choque dianteiro ao traseiro e do solo (pneu) ao teto, sem margens extras.
- O retângulo da imagem deve corresponder 1:1 ao bounding box em mm (`lengthMm × heightMm` na lateral; `widthWithMirrorsMm ?? widthMm` × `heightMm` na frente/traseira).
- Fundo transparente (WebP ou PNG). Sem sombras soltas fora do carro.
- Se a lateral vier espelhada em relação à convenção (nariz à esquerda), marque `flipSideHorizontal: true`.

### Licença e atribuição

Aceitamos apenas imagens com licença livre/CC compatível com o uso no projeto (por exemplo `CC0-1.0`, `CC-BY-4.0`) ou material próprio com liberação explícita. Sempre informe:

- `photoAttribution` — crédito legível
- `photoLicense` — rótulo curto da licença
- `photoSourceUrl` — link da origem ou da página da licença

Fotos proprietárias de montadoras **sem** permissão de redistribuição não devem ser enviadas.

## Fluxo de pull request

1. Crie um branch a partir de `main`.
2. Commits pequenos e focados (dados, assets, docs, testes).
3. Descreva a fonte das dimensões e, se houver fotos, a licença.
4. Garanta CI verde: lint, typecheck, testes e build.

## Scripts úteis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor local |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run test` | Vitest |
| `npm run build` | Build de produção |
