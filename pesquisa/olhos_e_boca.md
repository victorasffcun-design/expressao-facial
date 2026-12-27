# Olhos e boca: base para a skill `expressao-facial`

Pesquisa feita em 2026-12-27.

Marcas usadas aqui:
- **[F]** tem fonte na web, listada no fim com número. Quase sempre foi lido o **resumo da busca**, não o artigo inteiro.
- **[E]** estimativa ou regra prática de animação, sem fonte confirmada. Calibrar no olho.
- **[M]** conhecimento de memória do modelo, não conferido nesta pesquisa.

Quadros calculados a 30 fps (1 quadro = 33 ms).

## 1. Olhos

### 1.1 Piscada: frequência

| Estado | Piscadas/min | Intervalo médio | Marca |
|---|---|---|---|
| Lendo | ~4,5 (faixa 4–14) | ~13 s | [F1][F2] |
| Repouso, olhar parado | ~17 (faixa 5–26) | ~3,5 s | [F1][F2] |
| Conversando | ~26 (faixa 11–36) | ~2,3 s | [F1][F2] |
| Concentrado, espreitando, "travado" de medo | 3–8 | 8–20 s | [E] |
| Nervoso, agitado, depois do susto | 30–45, às vezes em par | 1,3–2 s | [E] |
| Sonolento | lentas e longas (300–500 ms) | 3–5 s | [E] |

- O intervalo **nunca é fixo**. Sortear, por exemplo, `media * U(0.5, 1.8)`; 10–15% de piscadas duplas. [E]
- Piscar junto com: virada de cabeça, sacada grande, fim de frase, mudança de ideia ou emoção. [E][M]

### 1.2 Piscada: duração

| Fase | Real | Usar na animação (30 fps) |
|---|---|---|
| Fechar | 75–100 ms [F3]; faixa 50–130 ms [F3] | 2 quadros (66 ms) [E] |
| Fechado | 10–50 ms [F3] | 1 quadro [E] |
| Abrir | mais lento que fechar, cerca do dobro [F3]; fechar é 40–47% mais rápido [F4] | 3–4 quadros (100–133 ms) [E] |
| Total | ~280 ms em média [F3]; faixa 100–400 ms [F5] | 6–7 quadros (200–230 ms) [E] |

- Curva: fechar acelerando (ease-in), abrir desacelerando (ease-out). [E]
- Pálpebra de cima faz quase todo o percurso; a de baixo sobe pouco. Os dois olhos juntos. [M]
- Boneco quadrado: escalar a altura do olho 100% → 10% → 100% funciona. [E]

### 1.3 Sacadas e microssacadas

- Olho não desliza para olhar outra coisa: **salta**. Deslizar só quando segue um alvo em movimento. [M]
- Duração da sacada ≈ **37 ms + 2,7 ms por grau** (variantes com base 20–30 ms) [F6]. 10° ≈ 64 ms (2 quadros); 30° ≈ 118 ms (3–4 quadros). Na tela: 1–3 quadros, sem suavizar muito.
- Entre sacadas, fixação de ~200–600 ms; em conversa, alternar olho esquerdo, olho direito e boca do outro. [E][M]
- Microssacadas: ~1–2 por segundo em fixação forçada, ~0,5/s olhando cena livre; as menores duram ~14 ms [F6]. Em desenho: tremer a pupila 1 px a cada 0,5–1,5 s, só em close; em plano aberto, omitir. [E]

### 1.4 Olho e cabeça

- Alvo visual: o **olho sai primeiro**, a cabeça vem **20–40 ms** depois [F7] (dados em boa parte de primatas).
- Som inesperado: a **cabeça pode sair antes** do olho [F7]. Útil no susto com barulho.
- Alvo previsível: a cabeça pode antecipar 150–200 ms (estudo com macaco) [F7].
- Giros acima de ~20–25°: a cabeça passa a contribuir mais, proporcionalmente ao tamanho do giro [F7].
- Para o desenho ler bem, exagerar o atraso: olhos (1–2 quadros) → cabeça 3–5 quadros depois, com os olhos voltando ao centro enquanto ela chega → tronco por último. Piscada no meio do giro grande. [E]

### 1.5 Direção do olhar

| Situação | O que se sabe | Como animar |
|---|---|---|
| Pensando / lembrando | Desviar o olhar do interlocutor é típico e reduz carga cognitiva [F8] | Olhar sai para o lado ou para cima/baixo, segura 0,5–2 s, volta ao concluir [E] |
| Mentindo | **MITO**: a direção do olhar (regra da PNL "olhar para cima e para a direita") não distingue mentira de verdade [F9] | Não usar direção fixa. Contar pela situação: atraso, sorriso só na boca, olhar que confere a reação do outro [E] |
| Mentiroso "não olha no olho" | Também é crença popular sem regra confiável [M] | Pode até encarar demais [E] |
| Medo | Sem fonte obtida nesta pesquisa | Pálpebras abertas (branco acima da íris), olhar preso na ameaça OU sacadas rápidas entre ameaça e saída; quase sem piscar e depois várias seguidas [E] |
| Vergonha / tristeza | Sem fonte obtida | Olhar para baixo, pálpebra a meio [E] |

"Lado = tipo de pensamento" (lembrado x inventado) é o mesmo mito. [F9]

### 1.6 Pupila

- Excitação emocional **dilata**, seja a emoção boa ou ruim [F10]. A dilatação por som emocional apareceu ~2 s após o estímulo num estudo [F10b].
- Reflexo à luz: contrai quando a luz aumenta, começa em ~200–300 ms. [M]
- Na animação: transição lenta (0,5–2 s), só visível em close. Em desenho, a convenção de **encolher** a pupila no susto contraria a fisiologia, mas lê melhor. [E]

## 2. Boca na fala (português do Brasil)

### 2.1 Referência acadêmica

De Martino (Unicamp, 2005) definiu visemas dependentes do contexto para o português do Brasil, com coarticulação antecipatória e perseveratória [F11][F12]. A tabela original **não foi obtida** (site recusou ou falhou). A tabela abaixo é uma **simplificação própria para desenho** [E], não é a de De Martino.

### 2.2 Conjunto de formas (9 + repouso)

| Código | Forma | Abertura (0–1) | Largura | Detalhe |
|---|---|---|---|---|
| X | repouso | 0,0 | normal | boca relaxada, segue a emoção |
| MBP | lábios fechados | 0,0 | normal | lábios apertados |
| FV | dente no lábio | 0,1 | normal | dentes de cima sobre o lábio de baixo |
| A | bem aberta | 1,0 | normal | língua visível |
| E | média, esticada | 0,6 | larga | dentes aparecem |
| I | fechada, esticada | 0,25 | larga | "sorriso" |
| O | redonda média | 0,7 | estreita | |
| U | bico | 0,3 | muito estreita | |
| L | entreaberta, língua no céu da boca | 0,4 | normal | |
| C | entreaberta neutra (demais consoantes) | 0,2 | normal | dentes |
| CH (opcional) | bico aberto | 0,3 | estreita | pode virar U |

### 2.3 Grafema / sílaba → visema

| Escrita | Som (aprox.) | Visema |
|---|---|---|
| p, b | p b | MBP |
| m antes de vogal (ma, me) | m | MBP |
| m no fim de sílaba (bom, campo, sim) | nasaliza a vogal | **sem MBP** (só a vogal) |
| f, v, ph | f v | FV |
| a, á, à, â, ã | a ɐ | A (â, ã: abertura 0,7) |
| é, e tônico aberto | ɛ | E |
| ê, e fechado | e | E (abertura 0,45) |
| e final átono (leite, nome) | i | I |
| i, í, y | i | I |
| ó | ɔ | O (abertura 0,8) |
| ô, o | o | O (abertura 0,55) |
| o final átono (gato) | u | U |
| u, ú, w | u | U |
| ão, am final (falaram) | ɐ̃w | A → U |
| õe, ões | õj | O → I |
| ãe, ãi | ɐ̃j | A → I |
| em, en finais (bem) | ẽj | E → I |
| ai, ei, oi, au, eu, ou | ditongos | vogal 1 → vogal 2 (a 2ª curta) |
| l antes de vogal | l | L |
| l no fim de sílaba (sal, alto) | w | U |
| lh | ʎ | L → I |
| nh | ɲ | C → I |
| n antes de vogal | n | C |
| n no fim de sílaba | nasaliza | omitir |
| t, d (+ a, o, u) | t d | C |
| ti, di, te/de átono final | tʃi dʒi | CH → I |
| ch, x (som de ch), j, ge, gi | ʃ ʒ | CH |
| s, ss, ç, z, c(e,i), sc, x (som de s/z) | s z | C (dentes juntos) |
| x = "ks" (táxi) | ks | C |
| c, k, q, g (duro) | k g | omitir / C |
| qu, gu antes de e, i (quero, guerra) | k g | u mudo |
| qu, gu antes de a, o (quase, água) | kw gw | C → U |
| r, rr | h, ɾ | omitir (usa a forma da vogal vizinha) |
| h inicial | mudo | omitir |

Exceções da escrita (x, e/o abertos ou fechados) não se resolvem só pela grafia: manter um dicionário pequeno de exceções. [E]

### 2.4 Coarticulação

- Uma forma de boca depende das vizinhas; "s" e "t" mudam muito com o contexto, "p" e "f" quase nada [F13].
- Regras práticas [E]:
  1. MBP e FV **sempre** aparecem, inteiras, por no mínimo 2 quadros.
  2. Consoante antes de "o/u" já vem com bico (em "tu", "so" a boca arredonda antes).
  3. C, R, K, H herdam abertura e largura da vogal seguinte.
  4. Interpolar entre formas (1–2 quadros), não trocar seco, salvo no estilo recortado.
  5. Sílaba átona: 60% da abertura da tônica.

### 2.5 Antecipação em relação ao som

- Em fala natural, o movimento visível da boca precede a voz em **100–300 ms** [F14]. Isso é medido sobretudo no começo de fala; a regra não vale para toda sílaba. Há literatura que contesta e encontra também sobreposição e atraso [F15].
- Na animação: adiantar a boca **1–2 quadros (33–66 ms)** [E]. No início de frase depois de pausa, começar a abrir ou preparar os lábios 100–150 ms antes [E]. Boca **atrasada** é pior que adiantada [E][M].

### 2.6 O que omitir

- Não animar todo fonema nem toda sílaba: fica mecânico; usar as formas mais claras [F16][F17].
- Priorizar bocas fechadas, que separam as palavras [F16].
- Regras práticas [E]:
  - No máximo ~8–10 formas por segundo; nenhuma forma com menos de 2 quadros.
  - Se estourar, cortar nesta ordem: r/h, k/g, n, s/t, vogais átonas. Nunca cortar MBP, FV e vogal tônica.
  - Não fechar a boca entre palavras ligadas; repouso só em pausa > 200 ms.
  - A emoção manda no formato (cantos da boca, largura); o visema só modula a abertura. Sorriso triste, fala com raiva etc. continuam visíveis.
  - Fala falsa costuma ser só boca: somar sobrancelha, cabeça e piscada na sílaba forte, com a cabeça/sobrancelha saindo 2–4 quadros antes da palavra.

### 2.7 Do texto com tempos por palavra para visemas

Fontes de tempo: os tempos por palavra que já houver no projeto. Para tempos por **fonema**, o Montreal Forced Aligner tem modelo de português (Brasil e Portugal) e dicionário brasileiro [F18]; precisão não publicada no cartão do modelo. Não instalado nem testado.

Algoritmo sem alinhador [E]:
1. Para cada palavra (início, fim), converter a grafia em lista de visemas pela tabela 2.3.
2. Dar pesos de duração: vogal tônica 2,0; vogal átona 1,0; semivogal 0,5; MBP/FV 0,8; outras consoantes 0,6.
3. Repartir `fim - inicio` pelos pesos.
4. Adiantar tudo em 50 ms.
5. Fundir formas iguais vizinhas; remover as menores que 66 ms (exceto MBP/FV, que são esticadas até 66 ms).
6. Pausa > 200 ms entre palavras: inserir X.
7. Melhorar usando o volume do áudio (RMS por quadro) para multiplicar a abertura das vogais: `abertura * (0.6 + 0.4 * rms_norm)`.

Esqueleto (não testado; espera a saída já classificada):

```python
PESO = {"tonica": 2.0, "atona": 1.0, "semi": 0.5, "labial": 0.8, "cons": 0.6}

def tempos(sons, ini, fim, adianta=0.05):
    """sons = [(visema, classe)] de UMA palavra."""
    total = sum(PESO[c] for _, c in sons)
    if not total:
        return []
    t, saida = ini, []
    for v, c in sons:
        d = (fim - ini) * PESO[c] / total
        saida.append((max(0.0, t - adianta), max(0.0, t + d - adianta), v))
        t += d
    return saida
```

Exemplo: "bom" → MBP, O (o "m" final não fecha a boca). "gente" → CH, E, CH, I.

## Fontes

- [F1] https://pubmed.ncbi.nlm.nih.gov/9399231/
- [F2] https://medrxiv.org/content/10.1101/2022.11.19.22282503v1.full-text
- [F3] https://www.frontiersin.org/journals/systems-neuroscience/articles/10.3389/fnsys.2023.1242654/full (atribuição ao artigo exato dentro da busca é provável, não conferida)
- [F4] https://pubmed.ncbi.nlm.nih.gov/18565090/
- [F5] https://Www.Wikipedia.org/wiki/Blink
- [F6] https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7166123/ e https://par.nsf.gov/servlets/purl/10429897 (a busca não separou qual número vem de qual)
- [F7] https://pmc.ncbi.nlm.nih.gov/articles/PMC3191847 e https://pmc.ncbi.nlm.nih.gov/articles/PMC2637015 (idem)
- [F8] https://dro.dur.ac.uk/14079 e https://dspace.stir.ac.uk/handle/1893/386
- [F9] https://uhra.herts.ac.uk/id/eprint/3518/ (Wiseman et al., 2012, PLoS ONE)
- [F10] https://pmc.ncbi.nlm.nih.gov/articles/3612940/ (Bradley et al., 2008)
- [F10b] https://pmc.ncbi.nlm.nih.gov/articles/PMC5597452 (atribuição provável, não conferida)
- [F11] https://core.ac.uk/download/296838789.pdf (tese; download recusado, só resumo da busca)
- [F12] https://www.dca.fee.unicamp.br/~leopini/private/pubs/artigo_iberdiscap04.pdf (idem)
- [F13] https://resources.mpi-inf.mpg.de/FAM/publ/wscg2002.pdf (atribuição provável)
- [F14] https://pmc.ncbi.nlm.nih.gov/articles/PMC2700967 (Chandrasekaran et al., 2009)
- [F15] https://elifesciences.org/articles/48116.pdf (cita Schwartz & Savariaux, 2014; números não conferidos)
- [F16] https://www.pluralsight.com/resources/blog/software-development/proven-tips-animating-believable-lip-sync
- [F17] https://ict.usc.edu/pubs/A%20Practical%20and%20Configurable%20Lip%20Sync%20Method%20for%20Games.pdf
- [F18] https://huggingface.co/MontrealCorpusTools/portuguese_mfa

## Pendências

- Tabela original de visemas de De Martino (ler a tese ou https://econtents.sbu.unicamp.br/eventos/index.php/pibic/article/download/1017/1088/5441, PDF comprimido que o leitor de página não decodificou).
- Fonte para olhar de medo, vergonha e tristeza.
- Testar o esqueleto de código e calibrar o avanço da boca num vídeo real.
