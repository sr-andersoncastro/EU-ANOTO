# Eu Anoto Gastos

App Android só de **finanças** (ganhos, gastos, orçamento, contas recorrentes, relatórios, backup) com **uma** função especial: **ler as notificações do banco** e deixar os gastos e ganhos prontos para confirmar.

Montado com o mesmo método do ColorDrive (`apktool` + `dx` + `apksig`, sem Android Studio).
A interface é a do Eu Anoto v0.9 (HTML/JS), sem voz, sem localização, sem Drive e sem bloqueio por biometria.

## O que faz
- **Leitura de notificações** (`NotifService`): só dos apps de banco marcados na lista (Nubank, Inter, Itaú, Bradesco, Banco do Brasil, Caixa, Santander, Mercado Pago, PicPay, C6, PagBank, Google Carteira, Samsung Wallet). Notificação de qualquer outro app é descartada sem ser lida nem guardada.
- Reconhece compra, Pix, pagamento, saque (gasto) e Pix/transferência recebida (ganho). Ignora fatura, oferta, empréstimo, código, limite e rendimento. Na dúvida, não lança.
- O que for reconhecido aparece no **Início** em "Detectados nas notificações". Para cada item: **Adicionar**, **Editar** (abre o lançamento para ajustar categoria/valor) ou **Ignorar**. Também há "Adicionar todos" e a opção "Adicionar gastos sozinho" (desligada por padrão). **Pix recebido e outros ganhos nunca entram sozinhos**: ficam na fila "Aguardando sua decisão" (Adicionar, Editar, Ignorar ou Decidir depois).
- Categoria sugerida pelo nome do local (posto → Combustível, mercado → Mercado, etc.); o resto vai para "Outros gastos" / "Outros ganhos".
- **Sem permissão de internet**: nada sai do aparelho. Só guarda valor, local, forma de pagamento, hora e o texto da notificação (para você conferir), até você aceitar ou ignorar.

## Aparência
Tema **escuro** (padrão), no estilo do ColorDrive: fundo preto em degradê e quadrados com borda neon intensa e interior esfumaçado (a cor da borda vaza para dentro). Uma chave no topo e em Ajustes → Aparência liga e desliga o modo escuro; o logo do app aparece como marca-d'água no fundo (visível através dos quadrados), como no ColorDrive. A escolha fica salva e a barra de status do Android acompanha.

## Instalar e ativar (Android 8+)
1. Instale o `EuAnotoGastos-v1.17.1.apk` (permita "instalar apps desconhecidos" para o app que abrir o arquivo).
2. Abra o app → **Ajustes → Leitura das notificações**.
3. **Android 13 ou mais novo:** toque em *Abrir informações do app* → menu **⋮** → **Permitir configurações restritas**. (O Android bloqueia o acesso às notificações para apps instalados fora da Play Store até você fazer isso.)
4. Toque em *Liberar acesso*, escolha **Eu Anoto Gastos** e ative.
5. Confira os bancos que quer ler na mesma tela.

Em alguns celulares (Samsung, Xiaomi) é preciso tirar o app da economia de bateria para a leitura não parar.

## Limites conhecidos
- **Não foi testado em celular de verdade** pelo autor do código; o interpretador foi testado com textos de exemplo (`test/ParserTest.java`), que são aproximações. Os textos reais de cada banco variam: se algum gasto não for reconhecido ou vier errado, mande o texto da notificação para ajustar as regras em `NotifParser.java`.
- Os nomes de pacote dos apps (`Apps.java`) podem estar errados para algum banco; um pacote errado simplesmente não lê nada.
- Os dados ficam no armazenamento do app, **sem criptografia extra** (o Eu Anoto v0.9 usava o cofre do Android).
- Só Android. iPhone não permite que um app leia notificações de outros apps.
- Assinatura apenas v2 (Android 7+), porque o `apksig` disponível aqui é antigo.

## Gerar o APK
Precisa de Java 17+ e Python 3. Numa pasta de ferramentas, baixe (todos do Maven Central):

| Arquivo | Origem |
|---|---|
| `apktool.jar` | `org.apktool:apktool-cli:2.12.1` |
| `apksig.jar` | `com.android.tools.build:apksig:2.3.0` |
| `dx.jar` | `com.jakewharton.android.repackaged:dalvik-dx:16.0.1` |
| `android.jar` | `org.robolectric:android-all:15-robolectric-14663667-2` |

```bash
./build.sh /pasta/das/ferramentas   # roda os testes, compila, monta, assina e verifica
# resultado: saida/EuAnotoGastos.apk
```

## Pastas
| Pasta | O que tem |
|---|---|
| `src/` | Java: `MainActivity` (WebView), `Bridge` (ponte com a tela), `NotifService`, `NotifParser`, `Store`, `Apps` |
| `proj/` | Projeto do APK: manifesto, ícone, `assets/` (a tela em HTML/JS; `gastos.js` é a parte nova) |
| `test/` | Teste do interpretador de notificações |
| `assinatura/` | Alinhamento, assinatura e a chave `key.p12` (**privada: sem ela não dá para atualizar o app mantendo os dados**) |


## Procurar duplicados (v1.8.0)

Ajustes → *Procurar duplicados* (e um aviso no Painel quando há casos certos). Compara só lançamentos do mesmo tipo e **mesmo valor até os centavos**; pontua data, horário do registro, texto, forma de pagamento e categoria. *Idêntico* = mesmo valor, mesmo dia e registrados com até 2 min de diferença. Você escolhe qual manter; o resto vai para a Lixeira. Também sugere pares entrada×saída (transferência própria) e marca notificações que repetem um lançamento ou outra notificação (banco + Google Carteira). Teste do motor: `node test/dup-test.js`.

**Termômetro (1.8.1):** cada notificação com chance de ser repetida mostra 4 barras: 1 = só o mesmo valor, 2 = + mesmo dia, 3 = + horário ou texto parecidos, 4 = quase certo. Do nível 3 em diante ela fica de fora do "Adicionar todos" e da adição automática.

**Deslizar (1.9.0):** deslize para os lados para trocar entre Início, Extrato, Relatórios e Ajustes, com animação (também nos botões de baixo). Não age com janela aberta nem sobre barras que rolam de lado.

**Controle diário (1.10.0):** Relatórios mostra o gasto médio por dia, o dia mais caro, dias sem gastos, saldo médio e a lista dia a dia. Saíram todos os campos de trabalho de aplicativo (Uber, 99, custo do trabalho) do lançamento, dos relatórios, do PDF e do Excel; a categoria "Motorista" virou "Trabalho".

**Painel (1.11.0):** rosca única com ganhos (anel de fora) e gastos (anel de dentro), média do dia com medidores e gráfico dos últimos 30 dias. A rosca também aparece em Relatórios.

**1.12.0:** aviso de orçamento ao chegar em 80% e ao estourar o limite (e card "Orçamento do mês" no Painel); o app aprende categorias com o que você salva (Ajustes → Categorias aprendidas); contas e carteiras com saldo próprio, escolha no lançamento e notificações que caem na conta de mesmo nome do banco.

**Parcelas (1.13.0):** ao lançar uma despesa, escolha "Parcelado?" (2x a 12x); o valor digitado é o total e o app cria uma parcela por mês. O Painel mostra "Parcelas a pagar" e dá para apagar a parcela atual e as próximas.

**Comparação (1.14.0):** Relatórios e Painel comparam o período com o anterior (no Mês, com o mês passado nos mesmos dias já passados), com ganhos, gastos, saldo e variação por categoria.

**Possíveis gastos e ganhos (1.15.0):** avisos de conta a pagar (luz, água, telefone/internet, gás, condomínio, boleto...) e de possíveis ganhos (estorno, reembolso, benefício, salário) aparecem como "Possível gasto/ganho" e nunca entram sozinhos. Também lê SMS dos bancos. Em Ajustes → Leitura das notificações dá para ligar "Procurar contas a pagar em qualquer app" (desligado por padrão). Fatura de cartão não é sugerida, para não duplicar as compras já lançadas.

**Semana (1.15.1):** a semana vai sempre de segunda a domingo em todos os cálculos. Corrigido um deslocamento de 1 dia na comparação com a semana, o ano e o período anteriores.

**Aprende com você (1.16.0):** guarda por nome (ex.: "Padaria Sol") a última categoria, item, pagamento, conta, local e valor; ao digitar ou receber esse nome por notificação, já vem preenchido. Sugere os nomes que você já usou, começa lançamentos novos com a forma de pagamento e a conta que você mais usa e, na primeira vez, aprende com os lançamentos que já existem. Veja e apague em Ajustes → O que o app aprendeu.

**Assistente de pagamentos e deslizar fluido (1.17.0):** lembretes de boletos, fatura do cartão, contas e contas recorrentes, com notificação do Android 2 dias antes, 1 dia antes e no dia (às 9h por padrão); botão "Paguei" registra o gasto e já agenda o mês seguinte (fatura do cartão não cria lançamento, para não duplicar compras). Permissões novas: avisos (POST_NOTIFICATIONS) e reagendar depois de reiniciar o celular. A troca de páginas por gesto passou a acompanhar o dedo em tempo real, com a página vizinha já montada.

**1.17.1:** o Painel mostra o card "Gastos recorrentes" com todas as contas fixas, o total aproximado por mês e o próximo vencimento de cada uma.

### v1.18.0
- Primeira página (Painel) reformulada em layout compacto: KPIs 2×2 com ícone ao lado, anéis 3D lado a lado (Ganhos e gastos / Gastos por categoria), "Dia a dia" com medidores e gráfico de 30 dias, comparação em 3 colunas e listas mais densas.

### v1.18.1
- Início e Relatórios refeitos seguindo o desenho: Controle diário (4 indicadores + lançamentos diários com gráfico), Comparação com o período anterior com selo "Variação de gastos", anéis 3D lado a lado (Ganhos e gastos / Gastos por categoria), Evolução por dia, Ganhos por fonte e botões PDF/Excel. Menu "Extrato" passou a se chamar "Entradas".

### v1.18.2
- Sem repetição entre telas: os gráficos e quadros de análise (Controle diário, comparação, anéis, evolução, ganhos por fonte) ficam só em Relatórios. O Início mostra alertas, assistente de pagamentos, indicadores, gastos recorrentes, orçamento, parcelas, saldo por conta e últimos lançamentos.

### v1.18.3
- Início: removido o card "Gastos recorrentes" (os vencimentos continuam aparecendo no Assistente de pagamentos e em Ajustes).

### v1.19.0
- Início em quadros: Inserir gastos, Inserir ganhos, Ganhos e gastos recorrentes, Conferência de lançamentos automáticos e Conferência de boletos e contas (sempre visíveis), seguidos de indicadores, orçamento, parcelas, saldo por conta e últimos lançamentos.
- Recorrentes agora aceitam ganhos (ex.: salário): botão "Recebi" cria o lançamento de ganho.

### v1.19.1
- Janela de recorrentes refeita: "Ganhos e gastos recorrentes", separada em Gastos e Ganhos, com total por mês, valor em destaque e botões Paguei/Recebi.

### v1.19.2
- Reconhecimento mais rápido: a notificação agora avisa a tela na hora (antes esperava a próxima checagem), a checagem caiu de 4 s para ~1 s, o serviço pede para ser religado sozinho quando o Android o solta, e a tela de leitura ganhou a dica de bateria "Sem restrições".

### v1.19.3
- Dados mais seguros: além do armazenamento do WebView, cada salvamento grava uma cópia em arquivo no aparelho (com cópia anterior de reserva). Ao abrir, o app lê essa cópia primeiro; se o WebView perder os dados, eles voltam sozinhos.

### v1.20.0
- Revisão de notificações perdidas: ao ligar o serviço e sempre que o app abre, ele revisa o que ainda está na bandeja do Android e traz o que não tinha sido visto (sem duplicar). Botão "Revisar notificações perdidas" no Início e em Ajustes > Notificações.

### v1.20.1
- InfinitePay (io.cloudwalk.infinitepaydash) adicionada à lista de apps lidos; novas frases de saída reconhecidas ("Pagamento de R$ … realizado", "Transferência de R$ … enviada").

### v1.20.2
- Lista de apps lidos ampliada: Banco PAN, BTG Pactual, Neon, RecargaPay, Next, Revolut e Wise (pacotes conhecidos) e reconhecimento por trecho do nome para Sofisa, Digio, Agibank, Banco Bari, BMG, 99Pay, XP e BV.

### Retorno à v1.20.2
- Pedido do usuário: voltar à v1.20.2. As versões 1.21.0 a 1.24.0 foram desfeitas (continuam no histórico do git). O número interno (versionCode) subiu para 42 só para o Android aceitar instalar por cima, sem apagar dados.

### v1.20.3
- Nova paleta de cores, tirada da foto de referência (rosa, pêssego, lavanda, menta e coral), aplicada em tudo (temas claro e escuro, gráficos, botões e janelas). Os cards e o layout ficam exatamente como na 1.20.2.

### v1.20.4
- Reconhece o aviso "Você tem um novo boleto" (Nubank e similares) como possível gasto, mostrando o tipo (luz, água, mensalidade...) e quem cobra. Ex.: "Conta de luz · Companhia estadual de distribuicao de energia", R$ 353,71.

### v1.20.5
- Aviso de novo boleto/DDA reconhecido como possível gasto em qualquer banco (Itaú, Bradesco, Santander, Inter, Caixa, C6, BB, PicPay, Mercado Pago, Sicredi...), com o nome de quem cobra.
- Mais bancos reconhecidos pelo nome do app (Sicredi, Sicoob, Banrisul, Safra, Ailos, Unicred).

### v1.21.0
- Novo setor **Cartão de crédito** no Início: total de compras no crédito do mês, barra Crédito x Débito x Pix e lista por mês (com navegação) e por dia; parcelas entram no mês de cada uma.
- Notificações: compra no cartão sem a palavra "débito", compra parcelada e "Pix no crédito" agora são reconhecidas como Cartão de crédito.
