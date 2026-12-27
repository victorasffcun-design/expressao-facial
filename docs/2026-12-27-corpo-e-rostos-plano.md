# Rostos diferentes e corpo inteiro: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (ou subagent-driven-development). Passos em checkbox.

**Goal:** rostos bem distinguíveis e personagens de corpo inteiro que se mexem com o mocap.

**Architecture:** o rosto continua em `rosto.js`, com mais parâmetros de geometria. O corpo é um desenhador 2D novo (`corpo.js`) que recebe juntas já projetadas; `pose.js` faz a projeção a partir de `movimento-humano/dados.js`.

**Tech Stack:** canvas 2D, JS puro, node 24 (testes), Chrome headless (folhas PNG), sem instalar nada.

**Spec:** `docs/2026-12-27-corpo-e-rostos-design.md`

Caminhos relativos a `~/.claude/skills/expressao-facial`.

## Global Constraints
- JS simples, sem internet, roda no navegador e no node (mesmo padrão UMD de `kit.js`).
- `Rosto.desenhar`, `Kit.criar` e `crianca|mulher|homem|velha` continuam funcionando.
- Dentes diferentes entre personagens, sem grade. Variar com a idade.
- Sentado: de lado, pernas em L, sem atravessar o banco.
- Sem commit no GitHub sem o usuário pedir. Antes da Tarefa 1, copiar a pasta para `docs/antes/` (volta atrás).
- Nada de folha "aprovada" sem eu abrir o PNG e olhar.

## Review Focus
1. Mesma semente dando personagem diferente depois da mudança: aceito uma vez (rostos mudam), mas estável dali em diante (teste na T1).
2. Peças novas quebrando as expressões (boca fora do queixo comprido ou curto): folha com 4 expressões extremas (T1).
3. Braço na frente/atrás do tronco trocado ao andar de lado (T6).
4. Corpo sentado ou deitado, com juntas sobrepostas, gerando NaN ou membro virado (T5).
5. Óculos e chapéu brigando com penteado alto (blackpower, moicano, topete) (T2).

---

### Tarefa 1: rostos diferentes
**Files:** Modify `rosto.js` (`formaCabeca`, orelhas, posições de olho, nariz e boca), `kit.js`. Create `testes/rostos.js`, `scripts/folha.py`.

**Interfaces (Produces):**
- A ficha ganha: `testaAlt` (0.85 a 1.2), `bochY` (-12 a 14), `queixoTipo` (`redondo|pontudo|quadrado|furo|recuado|duplo`), `orelha` (0.7 a 1.45), `olhoY` somado a `olhoDy` (-9 a 9), `bocaDy` (-8 a 10), `narizDy` (-6 a 14). Ausente = valor atual.
- `Kit.diferenca(a, b) -> number`: distância só de geometria (sem cabelo, barba, pele, íris, roupa), cada campo normalizado pela sua faixa.
- `Kit.elenco(lista_de_opcoes, minimo = 1.2) -> ficha[]`: troca a semente até cada par passar de `minimo`.
- `python -I scripts/folha.py pagina.html saida.png L A`: Chrome headless `--screenshot`.

- [ ] Teste `testes/rostos.js` (`node:test`): `Kit.elenco` de 8 adultos tem todo par `>= 1.2`; `Kit.criar({semente:5})` duas vezes é `deepStrictEqual`; os 4 nomes fixos seguem em `Rosto.personagens`.
- [ ] `node --test testes/` falha.
- [ ] Implementar. Faixas exageradas também em `ROSTOS`, `OLHOS`, `NARIZES`, `BOCAS` (larg 70 a 108, olho 0.7 a 1.35, nariz 0.6 a 1.7).
- [ ] Teste passa. Folha: 24 cabeças **carecas e da mesma cor** (prova de que a forma varia) e 6 rostos × `neutro, raiva, medo, gargalhada`. Olhar e corrigir.

### Tarefa 2: óculos e chapéus
**Files:** Create `acessorios.js`. Modify `rosto.js`, `kit.js`.
**Interfaces:** ficha `oculos: null|'redondo'|'quadrado'|'gatinho'|'meialua'`, `chapeu: null|'bone'|'palha'|'gorro'|'lenco'|'social'`; `Acessorios.oculos(c, F, geo)`, `Acessorios.chapeu(c, F, geo)` com `geo = {fx, olhoY, u, W}`.
- [ ] Teste: `Kit.criar({oculos:'redondo'}).oculos === 'redondo'`; sem pedir, bebê nunca tem óculos; 100 sementes.
- [ ] Implementar; folha com cada acessório sobre `blackpower, moicano, topete, coque`.

### Tarefa 3: folha de rostos para o usuário (PARADA)
- [ ] `exemplos/rostos-v2.png`: 40 personagens por idade e sexo. Enviar e **esperar aprovação**.

### Tarefa 4: modelo de corpo
**Files:** Create `corpo-kit.js`, `testes/corpo.js`. Modify `kit.js`.
**Interfaces:**
- `CorpoKit.TIPOS`: `magro, medio, gordo, forte, barrigudo, curvado`.
- `ficha.corpo = {tipo, altura, cabecas, ombro, cintura, quadril, barriga, braco, perna, mao, pe, curvatura, roupa:{cima, baixo, calcado, corCima, corBaixo, corCalcado}}`.
- `cabecas`: bebê 3, criança 3.8, adolescente 5, adulto 5.6, maduro 5.5, idoso 5.2.
- `cima`: `camiseta|camisa|regata|vestido|casaco`; `baixo`: `calca|bermuda|saia|short`; `calcado`: `tenis|sapato|chinelo|bota|descalco`.
- [ ] Teste: mesma semente, mesmo corpo; cada tipo pedido é respeitado; `vestido` não vem com `baixo`; bebê nunca é `forte` nem `barrigudo`; cabeças conforme a tabela.
- [ ] Implementar; passar.

### Tarefa 5: desenho do corpo parado
**Files:** Create `corpo.js`, `exemplos/corpos.html`.
**Interfaces:**
- `Corpo.parado(ficha, vista) -> juntas`; `juntas = {nome: {x, y, z}}` com os nomes do mocap (`Hips, Spine1, Neck1, Head, LeftArm, LeftForeArm, LeftHand, LeftUpLeg, LeftLeg, LeftFoot, LeftToeBase` e `Right*`), y para baixo, z maior = mais perto.
- `Corpo.desenhar(c, ficha, juntas, {vista, canais, maoE, maoD}) -> {ordem: string[]}`; `maoE/maoD`: `aberta|fechada|aponta|segura|relaxada`.
- Membros como formas afuniladas com `volume` (exportar `macia`, `volume`, `tons` como `Rosto.pincel`). `Rosto.desenhar` aceita `ficha.semTronco` para não desenhar pescoço e gola.
- [ ] Teste com contexto falso que registra chamadas: para todo tipo × idade × vista, nenhuma coordenada `NaN`; com duas juntas no mesmo ponto também não.
- [ ] Implementar de frente, depois três quartos e lado. `exemplos/corpos.html` + PNG: todos os tipos, idades, roupas e mãos.
- [ ] Enviar a folha e **esperar aprovação do traço (PARADA)**.

### Tarefa 6: cabeça de perfil e três quartos
**Files:** Create `perfil.js`. Modify `rosto.js`.
**Interfaces:** `Rosto.desenhar(c, canais, ficha, {vista:'frente'|'tres_quartos'|'perfil', lado:1|-1})`; sem o 4º argumento, igual a hoje. Perfil usa os mesmos canais (boca, pálpebra, sobrancelha).
- [ ] Teste: as 94 expressões nas 3 vistas sem `NaN`; chamada com 3 argumentos gera a mesma sequência de chamadas de antes (gravada antes de mexer).
- [ ] Implementar; folha com 8 rostos aprovados nas 3 vistas, conferindo que são a mesma pessoa.

### Tarefa 7: movimento
**Files:** Create `pose.js`, `testes/pose.js`, `exemplos/andar.html`.
**Interfaces:** `Pose.juntas(MOVIMENTOS, clipId, t, vista, ficha) -> juntas` (cinemática direta dos quatérnios, gira pela vista, projeta ortográfico, reescala os ossos pelas medidas da ficha, pé mais baixo em y=0).
- [ ] Teste: `andar-normal` em t=0..2 s: chão nunca abaixo de 2 unidades; de lado, `ordem` põe os membros do lado distante antes do tronco; todo clipe do catálogo nas 3 vistas sem `NaN`.
- [ ] Implementar. Capturar quadros de `andar-normal`, `acenar` (ou o gesto equivalente do catálogo) e um sentado, nas 3 vistas, com banco no sentado. Olhar e corrigir.

### Tarefa 8: visor, documentação e conferência
**Files:** Modify `kit.html`, `SKILL.md`; atualizar `exemplos/`.
- [ ] `kit.html` escolhe corpo, roupa, vista e movimento.
- [ ] `SKILL.md`: API nova e limites reais vistos.
- [ ] `node --test testes/` e `node scripts/validar-expressoes.js` passam.
- [ ] Rodadas de melhoria: no mínimo 3 (anatomia, encaixe, qualidade), olhando PNGs.
