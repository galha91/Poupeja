# Instagram (@poupeja.oficial): gerador das peças

As tarefas agendadas do Instagram usam o `gerar.mjs` daqui (vão buscá-lo à
`main`). Mudar este ficheiro muda o que é publicado a seguir: testar primeiro
com um spec de cada formato e ver a folha `-ver.jpg`.

Mudanças só em `docs/` não geram deploy do site.

```
node docs/instagram/gerar.mjs spec.json saida.mp4   # "reel" 9:16 ou "story" 16:9
node docs/instagram/gerar.mjs spec.json pasta/      # "slides": 01.jpg, 02.jpg…
```

Precisa de Chrome, ffmpeg e do registo npm (HyperFrames e GSAP). Demora cerca
de um minuto por vídeo. A música é original, feita no próprio ficheiro.

## Spec

| Campo | Reel | Story | O quê |
|---|---|---|---|
| `formato` | `"reel"` | `"story"` | |
| `hook` | sim | | o gancho, até ~55 caracteres |
| `itens` | opcional | | 3 a 6 cartões do gancho; sem isto, os nomes das linhas por ordem alfabética |
| `title`, `note`, `foot` | sim | sim | do `foot` só se mostra o que vem antes do `·` |
| `rows` | sim | sim | 2 a 5: `[nome, texto, número]`, a melhor primeiro |
| `hi` | sim | sim | `min`/`max` destacam a 1.ª; `none` destaca as que têm `true` em 4.º lugar |
| `key_pre`, `key_val`, `key_sub` | sim | | a frase-chave |
| `badge`, `badge_sub` | | sim | a conclusão |
| `cta1` | sim | | "Comenta PALAVRA" |

Um vídeo, uma ideia: o reel de preços não leva jantar (um campo `jantar` no
spec é ignorado). O jantar tem um reel só dele.

`"formato": "jantar"`: `hook`, `itens` (3 a 6 ingredientes), `note` (quanto
custa ao todo e o que fica de fora), `cta1` e `jantar` = `{nome, preco, foto}`,
com `preco` por pessoa ("2,43 €") e `foto` = nome em `public/receitas/fotos`.
Os valores leem-se na página da receita no site, no próprio dia.

`slides`: os mesmos tipos do gerador antigo (`cover`, `bars`, `big`, `cta`),
com `numbered` e `story` (true = 9:16).

A barra branca e o amarelo estão à escala: o amarelo é a diferença para a mais
cara. Quando os números são muito diferentes (percentagens), as barras ficam
todas iguais.

Recurso quando isto falha: o `reel.py`/`gen.py` guardados na Vercel
(projeto poupeja-social), que leem o mesmo spec.
