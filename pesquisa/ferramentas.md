# Ferramentas gratuitas: expressão facial e sincronia labial

Pesquisa de 2026-12-27. Nada foi baixado, instalado ou executado.
Marcas: **[P]** licença lida na própria página; **[B]** só resultado de busca; **[M]** memória, não conferido. Não é parecer jurídico.

## Recomendação curta

1. **Padrão de nomes:** usar os nomes ARKit (52) como "idioma" da skill. No boneco 2D ou quadrado, um subconjunto de 12 a 15 controles basta (piscar, olhar, sobrancelhas, boca aberta, sorriso, bico, tristeza).
2. **Sincronia labial nos vídeos (Remotion):** Rhubarb com `--recognizer phonetic` para áudio em português. MIT, gera JSON com tempos, roda no Windows.
3. **Jogos (tempo real, navegador):** wawa-lipsync (MIT) para o simples; HeadAudio ou TalkingHead (MIT) para 3D com visemas.
4. **Captura por webcam:** MediaPipe Face Landmarker (52 coeficientes), para gravar referências de atuação próprias e salvar em JSON. Conferir a licença antes de embutir o modelo num jogo.
5. **Modelos 3D:** desenhar as próprias expressões; se precisar de rosto pronto, 52blendshapes-for-VRoid-face ou avatar MPFB (CC0).
6. **Datasets:** não usar para treinar nem copiar. O que foi conferido ou listado tende a ser não comercial.

## Padrão ARKit 52 [M]

Referência oficial: https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation (não aberta nesta pesquisa).

- Olhos (14): eyeBlink, eyeLookDown, eyeLookIn, eyeLookOut, eyeLookUp, eyeSquint, eyeWide (cada um Left/Right)
- Mandíbula (4): jawForward, jawLeft, jawRight, jawOpen
- Boca (23): mouthClose, mouthFunnel, mouthPucker, mouthLeft, mouthRight, mouthRollLower, mouthRollUpper, mouthShrugLower, mouthShrugUpper; com Left/Right: mouthSmile, mouthFrown, mouthDimple, mouthStretch, mouthPress, mouthLowerDown, mouthUpperUp
- Sobrancelhas (5): browDownLeft, browDownRight, browInnerUp, browOuterUpLeft, browOuterUpRight
- Bochecha, nariz, língua (6): cheekPuff, cheekSquintLeft/Right, noseSneerLeft/Right, tongueOut

Os nomes são uma convenção útil; o site arkit-face-blendshapes.com (galeria visual) falhou por erro de certificado.

## Sincronia labial

| Item | O que faz | Licença | Comercial | Offline no Windows | Vale aqui |
|---|---|---|---|---|---|
| [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) ([licença](https://raw.githubusercontent.com/DanielSWolf/rhubarb-lip-sync/master/LICENSE.md)) | Áudio WAV/OGG vira bocas 2D (A–F + G, H, X) em TSV/XML/JSON/DAT | MIT [P], com componentes BSD/Boost | Sim; a página diz que os dados gerados são seus | Sim (binário de Windows, roda local) | **Sim, primeira escolha.** Português usa o reconhecedor `phonetic`, menos preciso que o inglês |
| [wawa-lipsync](https://github.com/wass08/wawa-lipsync) | Visema em tempo real pelo Web Audio; exemplo com three.js | MIT [P] | Sim | Roda no navegador, sem servidor (inferido) | Sim para jogos. Português não mencionado |
| [HeadAudio](https://github.com/met4citizen/HeadAudio) | Visemas em tempo real por áudio, sem transcrição | MIT [P] | Sim | No navegador, sem servidor [P] | Talvez. O modelo pronto parece ser só inglês; treinar português não tem guia |
| [TalkingHead](https://github.com/met4citizen/TalkingHead) | Avatar 3D GLB que fala, com visemas e expressões; tem módulo de **português do Brasil** | Código MIT [P] | Código sim; **avatares de exemplo variam** (vários são não comerciais; `mpfb.glb` é CC0) | Lip-sync roda no navegador; o TTS padrão é Google Cloud (online) | Sim como referência de mapeamento pt-BR e para 3D |
| [wLipSync](https://github.com/mrxz/wLipSync) | Lip-sync por MFCC em WASM (porte do uLipSync) | Não conferida | Conferir antes | Navegador | Baixa: exige perfil calibrado no Unity |

## Captura facial por webcam

| Item | O que faz | Licença | Comercial | Offline no Windows | Vale aqui |
|---|---|---|---|---|---|
| [MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker) | Imagem/vídeo vira pontos do rosto + 52 coeficientes; Web e Python | A página não informou a licença do código nem do modelo. Código Apache 2.0 [M]. Ver o model card (`litert-community/MediaPipe-FaceLandmarker` no Hugging Face) | Provável, **confirmar** | Provável via Python ou Web; Windows não citado na página | **Sim**, para gravar atuação própria como referência |
| [OpenSeeFace](https://github.com/emilianavt/OpenSeeFace) | Rastreamento facial por webcam | BSD-2 [B] | Código sim; há [alerta de terceiro](https://pipedot.org/700DK) sobre os dados de treino dos pesos, não verificado | Não conferido | Baixa; MediaPipe cobre o caso |

## Bibliotecas e modelos com blendshapes

| Item | O que é | Licença | Comercial | Vale aqui |
|---|---|---|---|---|
| [three-vrm](https://github.com/pixiv/three-vrm) | Carrega avatares VRM no three.js (expressões VRM [M]) | MIT [P] | Sim (o avatar VRM tem licença própria) | Só se usar avatar VRM |
| [52blendshapes-for-VRoid-face](https://github.com/hinzka/52blendshapes-for-VRoid-face) | 52 formas ARKit para rosto VRoid | Termos próprios [P]: uso pessoal e comercial livre, sem crédito | Sim; termos do VRoid e de terceiros continuam valendo | Sim, para teste 3D estilo anime |
| [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit) | Cabeça 3D com 53 formas em nomes estilo ARKit | Modelo Light: MIT [P]; Full: licença própria da USC | Light: sim (ler o LICENSE) | Referência de formas; realista demais para o desenho. Toca ou roda offline por ser só arquivos |
| Cabeça [Dragonboots MetaHuman](https://dragonboots.gumroad.com/l/metahumanhead) | 52 formas, grátis | Só estudo [B] | **Não** | Não |
| [3D Scan Store (cabeça grátis)](https://80.lv/articles/3d-scan-store-ships-a-new-high-quality-free-head-model) | Cabeça escaneada | Uso pessoal; comercial só com autorização [B] | **Não** sem autorização | Não |

Modelos são arquivos locais; funcionam offline no Windows.

## Datasets

| Dataset | Licença | Comercial |
|---|---|---|
| [RAVDESS](https://zenodo.org/records/1188976) | CC BY-NC-SA 4.0 [P] | **Não** (há licença paga) |
| [AffectNet](https://arxiv.org/pdf/1708.03985) | Não comercial / pesquisa [B] | **Não** |
| [FERV39k](https://arxiv.org/pdf/2203.09463) | Só pesquisa, inclui derivados [B] | **Não** |
| FER2013 ([lista](https://www.wikipedia.org/wiki/Facial_expression_databases)) | Fontes divergem (sem licença vs CC BY 4.0) [B] | Evitar |
| BEAT2 | Não conferido | Evitar até ler a licença |

## Pendências

- Licença do modelo do MediaPipe (model card).
- Termos do Live Link Face (iPhone) e opções de captura no Blender: não pesquisados.
- Avatar MPFB/MakeHuman e licença CC0: visto só via TalkingHead.
- Testar a qualidade do Rhubarb `phonetic` com narração em português.
