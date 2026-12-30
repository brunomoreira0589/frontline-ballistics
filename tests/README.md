# Rise of Riders — regressão de navegador (Playwright)

**Base validada:** V151 Lobby Montarias Corrigido, commit runtime 101f3b4, ZIP SHA-256
`e7f3b1bd07afd9219bf844f9a0ef9b4096bcf6e347d15e2bee0e5d53f6b09cc6`.

## Instalação no Windows

1. Extraia o ZIP-base em uma pasta de desenvolvimento. Extraia este pacote incremental na mesma pasta, de forma que `tests/` fique ao lado de `index.html`. Não substitui arquivos do jogo.
2. Instale Node.js 24 LTS (mínimo 20, verificado com v24.24.0).
3. Abra PowerShell na raiz do jogo:

```powershell
cd tests
npm ci
npx playwright install chromium
npm run test:functional
npm run report
```

Se npm estiver bloqueado pela política do PowerShell, use `npm.cmd` e `npx.cmd` com os mesmos argumentos. Não altere a política global do Windows. Inicializar localmente exige acesso ao registry npm e download dos navegadores.

## Comandos

| Comando (dentro de tests/) | Uso |
|---|---|
| `npm run test:functional` | Verificar funcionalidades sem referências visuais |
| `npm run test:visual` | Comparar screenshots com referências da plataforma |
| `npm test` | Executar tudo |
| `npm run test:headed` | Abrir Chromium visível |
| `npm test -- --project=mobile` | Apenas o perfil 844×390 |
| `npm test -- --grep "montarias" --grep-invert @visual` | Foco funcional |
| `npm run report` | Abrir relatório HTML local com capturas e diagnósticos |
| `npx playwright show-trace caminho/trace.zip` | Inspecionar trace de uma falha |

Se a porta TCP 4173 estiver ocupada, encerre o serviço local que a utiliza; a suíte não reutiliza servidor pré-existente. Nenhuma credencial é necessária.

## Visual: referências técnicas, não aprovação artística

Os snapshots Linux estão separados por dispositivo em `e2e/snapshots/linux/`. A comparação tem limiar de 0,5% de pixels diferentes e tolerância de cor de 0,2. Regiões de sprite/canvas em movimento são mascaradas; a captura completa fica anexada ao relatório. Isso não valida a animação quadro a quadro. Todos os testes visuais usam redução de movimento e imagens reais do runtime, sem redesenho.

No Windows ou ao trocar versão de Chromium/fontes, a rasterização pode mudar. **Não atualize referências automaticamente para esconder falhas.** Compare capturas com a direção aprovada, e só após revisão explícita execute `npm run test:baseline` para gerar o conjunto Windows. Depois rode `npm run test:visual`. A configuração impede atualização silenciosa em execução normal. Os snapshots atuais são referências técnicas da V151, pois a aprovação de lobby/montarias/maestria pelo usuário permanece pendente.

## Isolamento e cobertura

Servidor HTTP ligado apenas a 127.0.0.1, leitura GET/HEAD dos caminhos oficiais. Cada teste inicia contexto descartável e perfil fictício; requisições externas, WebSockets e service workers são bloqueados. Chamadas de maestria fora de ordem usam mock local de ACC.sb, nunca Supabase. Diagnósticos separam bloqueios intencionais de erros JS não tratados e falhas HTTP locais. Não há nenhuma modificação de runtime para permitir testes.

Projetos: desktop 1366×768 mouse; mobile 844×390 e 780×360 com toque e viewport móvel; aviso de giro 390×844. Abertura, menu de batalha (somente seleção, não iniciar), seleção/persistência de montarias, Cryon transitório, abas, setas, atributos, maestria e resposta assíncrona. Não cobre autenticação real, rede multiplayer, combate, economia, Mochila ou dispositivo físico. Os testes do lobby verificam a presença dos atalhos existentes, não implementam novas telas.

## GitHub Actions (opcional, não ativado)

O template em `github-actions/playwright.yml` pode ser copiado **somente após autorização** para `.github/workflows/playwright.yml` na raiz do repositório. Executa testes funcionais em PRs e via acionamento manual, sem publicar o jogo, sem segredos e com permissões somente de leitura; guarda relatório por 7 dias. A regressão visual exige referência aprovada no runner específico. O template não foi publicado nem executado remotamente.

## Produção e manutenção

Versionar apenas esta pasta de testes (código, lockfile, documentação e snapshots). Não versionar `node_modules/`, relatórios e `test-results/`. Não publicar `tests/` nem o workflow com o pacote estático de produção. O ZIP original de runtime permanece intocado. A cada atualização, executar testes funcionais e visual quando a plataforma possuir baseline; adicionar casos de regressão específicos para bugs corrigidos. Não alterar comportamento do jogo para acomodar teste sem evidência.

Para rollback, remova somente a pasta `tests/` adicionada (ou reverta apenas o commit da suíte); mantenha os arquivos oficiais. Para diagnóstico local em ambiente sem navegador Playwright disponível, o parâmetro opcional `PLAYWRIGHT_CHROMIUM_EXECUTABLE` seleciona um Chromium já instalado. Padrão: Chromium instalado pelo Playwright.
