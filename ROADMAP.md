# Roteiro de lançamento 1.0

## Concluído

- [x] Salvamento automático e manual no navegador, com carregamento e validação do progresso.
- [x] Controles mobile em paisagem sem exigir tela cheia.
- [x] Mundo maior que a viewport, câmera seguindo o jogador e arena com mais variedade visual.

## Etapas restantes

### 1. Estabilizar combate e controles

- Corrigir e testar colisões, dano, projéteis, ataques corpo a corpo e habilidades.
- Validar joystick, ataque e comandos simultâneos em celulares; confirmar que nenhum comando fica preso ao trocar de aba ou orientação.
- Criar uma lista de regressão reproduzível para desktop, mobile retrato e mobile paisagem.

**Regressão manual**

- [x] Mobile retrato: joystick e ataque simultâneos; liberar cada toque separadamente; orientação e perda de foco limpam os comandos.
- [x] Mobile paisagem: abrir `#jogar` em 844×390 e 568×320; arena e controles permanecem dentro da viewport sem tela cheia.
- [ ] Desktop e combate: validar WASD/mouse, colisões, dano, projéteis, golpes corpo a corpo e habilidades.

**Concluída quando:** os comandos respondem sem travamentos, dano e colisões são consistentes e os testes de regressão passam.

### 2. Integrar progressão e economia

- Consolidar atributos, XP, habilidades, passivas, equipamentos, inventário e loja em regras compatíveis.
- Rever custos, recompensas e curva de dificuldade; salvar e restaurar cada dado necessário.
- Definir explicitamente o que permanece após derrota e testar para evitar perda ou duplicação de progresso.

**Concluída quando:** compras e melhorias têm efeito verificável, a progressão é equilibrada e um ciclo salvar/carregar mantém o estado correto.

### 3. Finalizar a campanha

- Escrever a narrativa de Nininju em capítulos, com introduções e eventos em fases-chave.
- Diferenciar guardiões e desafios ao longo das 50 fases.
- Ajustar a dificuldade e validar a campanha completa, incluindo vitória, derrota e reinício.

**Concluída quando:** as 50 fases podem ser concluídas, a história aparece nos marcos previstos e não há bloqueios de progressão.

### 4. Criar campo de treinamento separado

- Oferecer uma arena própria para testar golpes, habilidades e equipamentos contra bonecos.
- Permitir retornar à campanha sem perder seu estado.
- Limitar recompensas de treino para impedir farming repetido.

**Concluída quando:** treino e campanha podem ser alternados sem misturar fases, inimigos ou recompensas indevidas.

### 5. Adicionar Arcade infinito

- Criar ondas contínuas, dificuldade progressiva, pontuação, recordes e recompensas.
- Manter esse modo separado da campanha e do seu progresso.

**Concluída quando:** a partida continua sem limite de fases e registra corretamente o resultado da run.

### 6. Adicionar Masmorra

- Criar andares exploráveis com inimigos, percepção de alcance, recompensas e chefes.
- Aumentar a dificuldade por andar e permitir encerrar ou continuar a exploração.

**Concluída quando:** os andares têm progressão própria e o modo funciona sem alterar indevidamente a campanha.

### 7. Implementar serviços online

- Escolher e configurar um backend para contas, autenticação e sincronização entre dispositivos.
- Criar ranking global, recompensa diária e desafios diários/semanais com validação no servidor.
- Definir privacidade, recuperação de conta e tratamento de falhas de conexão antes de publicar.

**Concluída quando:** os dados compartilhados sobrevivem à troca de dispositivo e pontuações/recompensas não dependem apenas do navegador.

### 8. Preparar e congelar a versão 1.0

- Testar desktop, celulares de entrada, retrato e paisagem.
- Corrigir regressões, acessibilidade, desempenho, carregamento e erros de console.
- Atualizar instruções, limitações, créditos e notas da versão.

**Concluída quando:** todos os critérios de lançamento abaixo passam; novas funcionalidades entram apenas após a 1.0.

## Fora do escopo da 1.0

- Fórum, comentários e recursos sociais. Reavaliar após o lançamento, para não bloquear o jogo principal.

## Critérios de lançamento

- Campanha de 50 fases, treinamento, Arcade infinito e Masmorra utilizáveis.
- Progressão e salvamento consistentes, sem perda ou duplicação conhecida.
- Controles e interface validados em desktop e mobile, inclusive em paisagem.
- Backend, contas, sincronização e ranking global funcionando.
- Nenhum bug crítico aberto; testes de regressão e documentação atualizados.

## Atualização no Git

- Cada etapa deve terminar com validação e um commit próprio, com escopo e resultado claros.
- Não marcar uma etapa como concluída nem integrar alterações que não passaram pelos critérios dela.
- Manter alterações incompletas em progresso e registrar bloqueios, sem misturá-las a etapas concluídas.
