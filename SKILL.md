---
name: expressao-facial
description: "Kit de personagens de desenho (canvas 2D): rosto, olhos, sobrancelha, nariz, boca, dentes, cabelo, barba, bigode, pele e marcas que variam com a idade e o sexo; 94 expressões faciais, boca sincronizada com a fala em português e motor de expressão no tempo. Use quando o pedido envolver criar personagem, expressão facial, emoção no rosto, boca falando, lip sync, piscadas, ou combinar rosto com movimento de corpo (skill movimento-humano) em vídeo ou jogo."
---

# expressao-facial

Kit de rosto em código: `rosto.js` desenha, `motor.js` decide a expressão ao longo do tempo, `boca.js` sincroniza a boca com as palavras, `volume.js` mede a voz. Tudo é JS simples, sem internet, roda no navegador e no node.

Pasta: `~/.claude/skills/expressao-facial`

## Arquivos

- `rosto.js` desenha · `kit.js` monta personagens · `motor.js` anima a expressão · `boca.js` e `volume.js` sincronizam a fala
- `expressoes.json` / `.js`: as 94 expressões
- `kit.html`: escolher e sortear personagens · `visor.html`: ver expressões (só os 4 personagens fixos)
- `exemplos/`: folhas de personagens, dentes
- `pesquisa/`: anatomia, olhos, boca e ferramentas, com fontes

## 1. Como ver

Abra `visor.html` no navegador (fica na pasta da skill; ele carrega os `.js` vizinhos). Escolha o personagem (`crianca`, `mulher`, `homem`, `velha`), a expressão e digite uma frase para ver a boca falar.

## 2. API

- `Rosto.desenhar(ctx, canais, personagem)`: desenha a cabeça centrada em (0,0), ~400 unidades de altura. Quem chama posiciona e escala. `Rosto.personagens` lista os quatro.
- `Motor.rostoNoTempo(roteiro, t, expressoes, opcoes)` -> canais. `roteiro = [{id, t, dur, intensidade}]`: `t` é o início da expressão, `dur` vai da entrada até o começo da saída. `expressoes` é `EXPRESSOES` (de `expressoes.js`, ou o `expressoes.json` em node). Opções úteis: `fala` (canais da boca), `humor:{id,intensidade}`, `micro:[{id,t,regiao}]`, `semente`, `piscadas:false`, `sacadas:false`, `respiracao:false`.
- `Motor.piscadas(roteiro, ate, expressoes, opcoes)`: agenda de piscadas, se precisar conferir.
- `Motor.CANAIS`: a lista de nomes de canais.
- `Boca.canais(palavras, t)`: canais da boca. `palavras = [{w, s, e}]` em segundos. Passe o mesmo array em todos os quadros (há cache).
- `Boca.ajustar(palavras, env)`: apara o silêncio nas pontas das palavras. Faça uma vez.
- `Boca.comVolume(palavras, t, env)`: como `canais`, mas a abertura segue o volume real da voz.
- `node volume.js audio.wav inicio fim saida.json`: mede a voz (precisa de ffmpeg no PATH). O tempo zero do `env` é `inicio`. O trecho precisa ter alguma pausa.

### Exemplo: render quadro a quadro

```js
// env: JSON gerado por volume.js. palavras: [{w,s,e}] no mesmo zero do env.
const pal = Boca.ajustar(palavras, env);          // uma vez
const roteiro = [
  { id: 'medo', t: 0.8, dur: 2.6, intensidade: 1 },   // começa ~1 s antes do corte
  { id: 'raiva', t: 4.0, dur: 3.0, intensidade: 0.8 }
];
const ctx = canvas.getContext('2d');
for (let f = 0; f < total * 24; f++) {
  const t = f / 24;
  const canais = Motor.rostoNoTempo(roteiro, t, EXPRESSOES, {
    fala: x => Boca.comVolume(pal, x, env)           // sem medição: Boca.canais(pal, x)
  });
  ctx.setTransform(1, 0, 0, 1, 540, 420);            // posição e escala: quem chama decide
  ctx.clearRect(-540, -420, 1080, 840);
  Rosto.desenhar(ctx, canais, 'mulher');
}
```

Passe `fala` em todos os quadros da cena falada, mesmo quando o texto ainda não começou. A presença de `fala` muda o ritmo das piscadas.

## 3. Combinar com o corpo

O corpo vem da skill `movimento-humano` (`~/.claude/skills/movimento-humano`). Cada expressão em `expressoes.json` tem o campo `corpo`, com ids de `movimento-humano\catalogo.json`. Use esses ids para escolher o movimento que acompanha a emoção. Rosto e corpo rodam no mesmo `t`.

## 4. Adicionar uma expressão

1. Edite `scripts/gerar-expressoes.js`. Cada linha segue `id|nome|corpo|canais|entra,segura,sai|nota`. Exemplo: `susto|Susto|...|si:1 ps:1 pu:-1 ...|.15,1.2,.9|nota`. Abreviações: `si`, `se` (sobrancelha), `ps`, `pi` (pálpebra), `bc` (canto da boca), `bo`, `bi`, `bl`, `ma`, `de`, `ln`, `la`, `lg`, `ru`, `pa`, `ox`, `oy`, `pu`, `cg`, `ci`, `ct`, `fr`, `ls`, `li`, `na`, `su`. Um valor só vale para os dois lados (D com 90%). Dois valores separados por `/` são E/D explícitos.
2. Rode `node scripts/gerar-expressoes.js`. Ele grava `expressoes.json` e `expressoes.js` na pasta da skill.
3. Rode `node scripts/validar-expressoes.js`. Ele confere se o JS e o JSON são iguais, ids repetidos, canais válidos e corpos existentes. Resultado em `validacao.txt`.
4. Veja no `visor.html`.

## 5. Regra de movimento

O usuário acha cara fixa que troca de uma vez falsa. Sempre use o motor (`Motor.rostoNoTempo`) com `roteiro` e `dur`, para a expressão entrar e sair aos poucos. Não coloque canais prontos num quadro só para trocar de emoção. A boca também passa pelo motor, em `fala`.

## 6. Limites conhecidos

- Só a frente e três quartos leve são bem tratados .
- O vídeo de teste foi medido e visto em quadros, mas o áudio não foi ouvido.
- O visor usa tempos de fala estimados, não os medidos.
- Segundo Q.md, as 94 expressões foram olhadas em folhas e 15 reajustadas. Continuam parecidas entre si: constrangimento/timidez, gratidão/ternura, euforia/feliz-surpreso. Discretas: atenção-escuta, desdém, esperança.
- Se uma expressão parecer falsa na tela, ajuste os canais ou tempos em `gerar-expressoes.js` antes de mexer em `rosto.js`.

## 7. Dentes

Cada personagem tem a sua dentição na tabela `DENTES`, em `rosto.js` (cor, largura, altura, curva, dentes da frente, fresta, dente que falta, dente torto). Personagem novo ganha uma entrada própria: o usuário não quer dentes iguais para todos.

## 8. Kit de personagens (`kit.js`)

`Kit.criar({ idade, sexo, semente, rosto, olhos, iris, sobrancelhas, nariz, boca, dentes, penteado, cabelo, barba, bigode, tipoBigode, pele, marcas })` devolve uma ficha; passe a ficha no lugar do nome: `Rosto.desenhar(ctx, canais, ficha)`. O que não for escolhido é sorteado pela semente, dentro do que combina com a idade (`bebe`, `crianca`, `adolescente`, `adulto`, `maduro`, `idoso`). Mesma semente, mesmo personagem. Use `ficha.escala` ao posicionar (bebê e criança são menores).

`kit.html` mostra as peças, sorteia personagens e escreve a linha `Kit.criar(...)` do escolhido. Guarde essa linha para o personagem voltar igual no próximo episódio.

Os quatro nomes antigos (`crianca`, `mulher`, `homem`, `velha`) continuam funcionando.

Homens: cortes `raspado`, `degrade`, `topete`, `social`, `moicano`, `dreads` e outros; barbas `porfazer`, `cavanhaque`, `cheia`, `longa`, `queixo`, `costeletas`; bigodes (`bigode: true` + `tipoBigode`) `padrao`, `fino`, `grosso`, `guidao`.

Pontos fracos: o moicano tem crista pequena e o bebê ainda lembra um adulto pequeno.

Regras do usuário: dentes diferentes entre os personagens; boca sem dentes em grade; variar conforme a idade.

A cabeça sozinha (`Rosto.desenhar`) serve para close. Corpo inteiro: seção 9. Óculos e chapéus vêm de `acessorios.js`.

## 9. Corpo inteiro e movimento

`corpo.html` é o visor: escolhe movimento, vista, expressão e personagem, e escreve a linha de código.

Scripts, nesta ordem: `rosto.js acessorios.js perfil.js corpo-kit.js kit.js maos.js corpo.js pose.js animar.js` e `../movimento-humano/dados.js`.

- Parado: `Corpo.desenhar(ctx, ficha, Corpo.parado(ficha, vista), {vista, canais})`.
- Em movimento: `Animar.desenhar(ctx, ficha, MOVIMENTOS, clipId, t, {vista, noLugar, canais})`. Origem = chão; 400 unidades = uma cabeça. `vista`: `frente`, `tres_quartos`, `perfil`. `noLugar: true` prende o quadril (esteira); sem ele o personagem anda pela tela.
- `canais` são os do motor de expressão (seção 2), então rosto e corpo rodam no mesmo `t`.
- Roupa e acessórios vão em `Kit.criar`: `roupa: {cima, baixo, calcado, corCima, corBaixo, estampa}`, `corpo` (`magro`, `medio`, `gordo`, `forte`, `barrigudo`, `curvado`), `acessorios`, `pose`.

Limites: não há cadeira nem outros objetos (quem senta parece flutuar); dedos quase parados; quem vira de costas no movimento continua mostrando o rosto; movimentos deitados e no chão não foram conferidos.
