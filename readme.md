# Gerenciador de tarefas em tempo real com WebSocket

Projeto da disciplina de **Redes de Computadores** que demonstra a comunicação entre um cliente Angular e um servidor WebSocket sobre TCP. Tarefas criadas, editadas ou excluídas em uma janela aparecem nas demais sem recarregar a página.

## Objetivo do trabalho

Demonstrar o uso de sockets TCP em uma aplicação cliente-servidor. O Angular fornece a interface de gerenciamento de tarefas. O servidor Node.js recebe as operações, armazena as tarefas e compartilha cada alteração com os navegadores conectados.

A proposta se aproxima do tema de servidor HTTP com CRUD pela criação, listagem, edição e exclusão de dados. Neste projeto, cada navegador mantém uma conexão WebSocket sobre TCP. A conexão permanece aberta para que o servidor possa enviar alterações assim que elas acontecem.

## Funcionalidades implementadas

- Criar tarefas com título, descrição e status (`pendente`, `em_andamento` ou `concluida`).
- Listar, editar e excluir tarefas, com confirmação antes da exclusão.
- Sincronizar as alterações entre clientes conectados por WebSocket.
- Exibir o estado da conexão, tentar reconectar automaticamente e solicitar a lista completa após a reconexão.
- Mostrar mensagens de erro recebidas do servidor ou geradas por falhas de comunicação.

## Tecnologias

- Angular 20 e TypeScript no cliente.
- Node.js e npm para instalar e executar o cliente e o servidor.
- WebSocket sobre TCP para troca de mensagens em JSON.
- Wireshark para a etapa de captura e análise de rede.

## Estrutura do projeto

```text
tr-redes/
├── package.json             # Comandos para executar o projeto pela raiz
├── readme.md
├── app/                     # Cliente Angular
│   ├── src/app/             # Interface e serviço WebSocket do cliente
│   ├── PROTOCOL.md          # Formato das mensagens WebSocket
│   └── package.json         # Dependências e comandos do Angular
└── server/
    ├── server.js            # Servidor WebSocket
    ├── store.js             # Armazenamento das tarefas
    └── package.json         # Dependências e comando do servidor
```

## Instalação e execução

É necessário ter **Node.js e npm** instalados. Na raiz do repositório, execute:

```bash
npm install
```

O comando instala as dependências de `app/` e `server/`. Inicie o servidor na porta **3000** com `npm run start:server`. Em outro terminal, na raiz do projeto, inicie o cliente:

```bash
npm start
```

Acesse `http://localhost:4200`. Para verificar a sincronização, abra duas janelas do cliente. Por padrão, o servidor salva as tarefas em `server/data/tasks.json`. Para gerar a versão de produção do cliente, execute `npm run build`.

## Comunicação entre cliente e servidor

Cada navegador abre uma conexão TCP com o servidor na porta `3000` e solicita a mudança de HTTP para WebSocket. Após o servidor aceitar a solicitação, o navegador envia `get_tasks` e recebe a lista atual em `tasks`.

Quando um navegador envia `create_task`, `update_task` ou `delete_task`, o servidor aplica a operação e transmite o resultado a todos os clientes conectados, inclusive ao remetente. As mensagens são JSON e estão descritas em [app/PROTOCOL.md](app/PROTOCOL.md).

## Demonstração com Wireshark

1. Inicie o servidor e o cliente Angular. Antes de abrir a aplicação nos navegadores, comece a captura no Wireshark. No Windows, com cliente e servidor na mesma máquina, selecione **Adapter for loopback traffic capture**. Essa interface é disponibilizada pelo Npcap. [Captura local no Windows](https://wiki.wireshark.org/captureSetup/loopback)
2. Na barra de filtro de exibição, aplique `tcp.port == 3000` para visualizar o tráfego entre os navegadores e o servidor. [Filtros de exibição do Wireshark](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html)
3. Abra `http://localhost:4200` em dois navegadores e aguarde o indicador **Conectado** nos dois. No primeiro, crie uma tarefa chamada **Teste Wireshark**, altere seu status e exclua a tarefa. Acompanhe cada mudança no segundo navegador sem recarregar a página.
4. Pare a captura e salve o arquivo como `tarefas-websocket.pcapng`.

| O que observar na captura | O que demonstra |
|---|---|
| `SYN` → `SYN, ACK` → `ACK` | Cada navegador estabelece sua própria conexão TCP com o servidor. |
| Solicitação com `Upgrade: websocket` e resposta `101 Switching Protocols` | O servidor aceita o uso de WebSocket na conexão. |
| `create_task` com destino à porta `3000` | O primeiro navegador solicita a criação da tarefa. |
| Dois `task_created` com origem na porta `3000` e portas de destino diferentes | O servidor envia a tarefa criada a ambos os navegadores. |

Para destacar as mensagens da aplicação, aplique `websocket && tcp.port == 3000` e expanda a seção **WebSocket** nos detalhes do pacote. Para a apresentação, registre os quadros da conexão TCP, do upgrade HTTP e da distribuição de uma alteração aos dois clientes. [WebSocket no Wireshark](https://wiki.wireshark.org/Websocket)

## Integrantes

- Fernanda Alves Campolin dos Santos
- Victor Novoli

**Disciplina:** Redes de Computadores

**Instituição:** Universidade Tecnológica Federal do Paraná (UTFPR)

**Status:** Em desenvolvimento
