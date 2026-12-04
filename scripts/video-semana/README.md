# Vídeo da semana (estilo placard)

Vídeo vertical de 15 s (1080×1920) para Reels, Stories e estado do WhatsApp: cabaz básico do Barómetro
em cada supermercado (o mais barato a verde) e média do gasóleo e da gasolina 95 no país (DGEG), com a
variação numa semana. Feito com HyperFrames (HTML → MP4). Corre fora da Vercel (regra 2 do CLAUDE.md).

## Gerar

1. Dados (Supabase, projeto `qpwzqlswobjryrnqpvsk`, só SELECT):
   - cabaz: `select jsonb_path_query_array(props->'semanas', '$[last]') from paginas_marca where tipo='inicio' and slug='barometro'`
     (usa `dia`, `artigos`, `lojas[].nome/total`, `empate`)
   - combustível: `select dia, tipo, media from precos_dgeg_diario where escopo='pais' and tipo in ('Gasóleo','Gasolina 95') and dia >= current_date - 15 order by tipo, dia`
     (`gasoleo`: os últimos 15 dias; `gasolina`: os últimos 8 ou mais)
2. Escrever `dados.json` com esse formato (ver o topo de `gerar.mjs`) e correr `node gerar.mjs dados.json`.
   Escreve `compositions/` e `legenda.txt`; recusa dados fora dos limites.
3. `npx --yes hyperframes@0.10.10 check` e `npx --yes hyperframes@0.10.10 render --output semana.mp4`.

`modelos/hook.html` e `modelos/fim.html` são fixos; `cabaz.html` e `comb.html` saem do `gerar.mjs`.
