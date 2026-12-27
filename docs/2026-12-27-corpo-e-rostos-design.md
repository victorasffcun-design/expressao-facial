# Rostos diferentes e corpo inteiro (aprovado em 2026-12-27)

## Intenção
Personagens inteiros para os próximos vídeos, cada um com cara e corpo próprios.
Queixa principal do usuário: os rostos estão muito parecidos.

## Objetivos
- Rostos distinguíveis sem contar cabelo, barba e cor.
- Corpo com variedade de tronco, braços, pernas, mãos e pés, coerente com a idade.
- Roupas e calçados.
- Cabeça em frente, três quartos e perfil.
- Corpo 2D movido pelos 219 movimentos da skill movimento-humano.

## Não objetivos
- Trocar o estilo de desenho (continua canvas 2D, JS simples, sem internet).
- Mexer na Matinta v4.
- Publicar no GitHub sem o usuário pedir.

## Restrições
- Compatibilidade: Rosto.desenhar, Kit.criar e os nomes crianca/mulher/homem/velha continuam funcionando.
- Dentes diferentes entre personagens, sem grade.
- Sentado: de lado, pernas em L, sem atravessar o banco.
- Expressão entra e sai aos poucos (motor).

## Caminhos considerados
1. Corpo 2D desenhado em código, guiado pelas juntas do mocap projetadas. Combina com o rosto atual; precisa resolver ordem de sobreposição dos membros. ESCOLHIDO.
2. Corpo 3D (manequim three.js) com rosto 2D colado. Movimento pronto, mas os estilos brigam.
3. Poses 2D fixas desenhadas à mão. Simples, mas sem movimento de verdade.

## Partes
1. Rostos: diferenças exageradas de formato; peças novas (queixo, orelha, testa, bochecha); óculos e chapéus.
2. Corpo: magro, médio, gordo, forte, barrigudo, curvado; por idade; peças escolhidas ou sorteadas por semente.
3. Roupas: camisa, vestido, calça, saia, bermuda, calçados.
4. Mãos: poses próprias (o mocap não mexe dedos).
5. Movimento: frente, três quartos e lado.

## Ordem de entrega
1. Folha de rostos novos, para aprovação.
2. Folha de corpos parados, para aprovação do traço.
3. Animação.

## Fica a critério de quem constrói
Organização dos arquivos, quantidade de peças e parâmetros de cada tipo.
