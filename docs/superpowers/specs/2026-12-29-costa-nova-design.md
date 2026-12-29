# Cais da Costa Nova: ilha única

## Porquê
As ilhas parecem todas iguais e genéricas. O Hugo quer mais detalhe e algo mais
único, sem o site ficar lento. A Costa Nova é a primeira; serve de bitola para
as outras seis, que só avançam depois de esta ser aprovada.

## O que se vê
Do canal para trás:

    duna + estorno   ~~~~~~~~~~~~~~~~~~~~~~~
    palheiros        [verm.][verde][azul][amar.][baixo]   em arco suave
    muretes          =|=|=|=  degraus  =|=|=|=
    passeio          calçada, bancos, 2 palmeiras
    praia            areia a descer para a água, rochas num dos lados
    cais             pontão atual

- **Forma:** contorno irregular em vez do disco. Areia a entrar na água à
  frente, enrocamento num lado, duna mais alta atrás.
- **Cinco palheiros, todos diferentes**, a partir de fotografias:
  1. vermelho, riscas verticais, varanda branca a toda a largura
  2. verde, riscas horizontais, varanda a toda a largura
  3. azul-claro, riscas verticais, varanda pequena ao centro
  4. amarelo, riscas verticais, varanda pequena, vasos
  5. vermelho, um só piso, riscas horizontais
- **Em geometria real:** beirados com tábua de remate na cor da casa, varandas
  com balaústres, caixilhos, portadas, portas, murete com vedação e degraus.
- **À volta:** estorno (erva das dunas), passadiço de madeira, duas palmeiras.
  Saem daqui os pinheiros, arbustos, barril e caixotes genéricos.
- **Noite:** janelas acendem com o ciclo atual; mantém-se um candeeiro.

## Abordagens
1. **Modelos em código (escolhida pelo Hugo).** Leves e coerentes com o barco e
   a luz de noite; demoram mais a afinar.
2. GLB de IA ou Sketchfab: detalhe rápido, mas pesados e de estilos misturados.
3. Mudar só a forma e a decoração: rápido, mas os edifícios continuam genéricos.

## Desempenho
- Costa Nova: no máximo 15 mil triângulos, e não mais draw calls do que este
  cais gasta hoje (medir antes e depois). Peças fixas juntas numa malha com
  cores por vértice; erva instanciada, sem sombra e fora do espelho de água.
- Ponte (cerca de 17 mil triângulos, usada 3 vezes na ilha): ficou em
  11,4 mil. A 6 a 8 mil, como previsto, o arco ficava anguloso.
- Resultado: total da ilha igual ou abaixo do atual (cerca de 205 mil
  triângulos e 230 a 310 draw calls). Os FPS reais confirma-os o Hugo, porque
  o browser de testes não tem GPU.
- Nenhum ficheiro novo para descarregar.

## Limites
- Caber no colisor atual (raio 8,2) e manter o ponto de atracagem.
- O mapa de Aveiro usa o mesmo cais: recebe os palheiros novos, assentes na
  areia que já lá existe. Os palheiros extra ao longo da restinga ficam iguais.
- Não mexer nas outras seis ilhas, na interface nem no conteúdo do CV.

## Verificação
Capturas antes/depois de dia e de noite, nos dois mapas; `?stats`; lint, tipos
e build. Sem commit nem push até o Hugo pedir.

## Fica ao critério de quem constrói
Medidas exatas, tons, posição das palmeiras e densidade da erva.

## Referências
Fotografias do Wikimedia Commons (categoria "Costa Nova do Prado"), só para
consulta: nenhuma é usada no site.
