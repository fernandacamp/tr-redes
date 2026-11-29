'use strict';

/**
 * Servidor WebSocket do gerenciador de tarefas em tempo real.
 * Protocolo: ver ../app/PROTOCOL.md
 *
 * Variáveis de ambiente:
 *   PORT       porta TCP (padrão 3000, a mesma que o cliente Angular usa)
 *   HOST       interface de escuta (padrão 0.0.0.0, aceita conexões de outras máquinas)
 *   DATA_FILE  arquivo JSON de persistência (padrão ./data/tasks.json; "none" desativa)
 */

const path = require('node:path');
const { WebSocketServer, WebSocket } = require('ws');
const { TaskStore } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_FILE =
  process.env.DATA_FILE === 'none'
    ? null
    : process.env.DATA_FILE || path.join(__dirname, 'data', 'tasks.json');
const HEARTBEAT_MS = 30000;
const MAX_PAYLOAD = 64 * 1024; // 64 KiB por mensagem

function log(...args) {
  console.log(`[${new Date().toISOString()}]`, ...args);
}

/**
 * Cria o servidor. Exportado como função para permitir testes automatizados
 * (porta 0 = porta aleatória livre, sem persistência).
 */
function criarServidor({ port = PORT, host = HOST, dataFile = DATA_FILE, silencioso = false } = {}) {
  const store = new TaskStore(dataFile);
  const wss = new WebSocketServer({ port, host, maxPayload: MAX_PAYLOAD });
  const info = (...a) => { if (!silencioso) log(...a); };

  const enviar = (ws, mensagem) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(mensagem));
  };

  // Envia a todos os clientes conectados, inclusive ao remetente (exigido pelo protocolo).
  const transmitir = (mensagem) => {
    const dados = JSON.stringify(mensagem);
    for (const cliente of wss.clients) {
      if (cliente.readyState === WebSocket.OPEN) cliente.send(dados);
    }
  };

  const erro = (ws, message) => enviar(ws, { type: 'error', message });

  function tratarMensagem(ws, mensagem) {
    switch (mensagem.type) {
      case 'get_tasks':
        // A lista completa só interessa a quem pediu (conexão nova ou reconexão).
        enviar(ws, { type: 'tasks', tasks: store.list() });
        break;

      case 'create_task': {
        const r = store.create(mensagem.task);
        if (!r.ok) return erro(ws, r.message);
        info(`task_created ${r.task.id} -> ${wss.clients.size} cliente(s)`);
        transmitir({ type: 'task_created', task: r.task });
        break;
      }

      case 'update_task': {
        const r = store.update(mensagem.task);
        if (!r.ok) return erro(ws, r.message);
        info(`task_updated ${r.task.id} -> ${wss.clients.size} cliente(s)`);
        transmitir({ type: 'task_updated', task: r.task });
        break;
      }

      case 'delete_task': {
        const r = store.delete(mensagem.id);
        if (!r.ok) return erro(ws, r.message);
        info(`task_deleted ${r.id} -> ${wss.clients.size} cliente(s)`);
        transmitir({ type: 'task_deleted', id: r.id });
        break;
      }

      default:
        erro(ws, 'Tipo de mensagem desconhecido.');
    }
  }

  wss.on('connection', (ws, req) => {
    const origem = `${req.socket.remoteAddress}:${req.socket.remotePort}`;
    ws.isAlive = true;
    info(`+ conexão de ${origem} (total: ${wss.clients.size})`);

    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('message', (dados, ehBinario) => {
      if (ehBinario) return erro(ws, 'Apenas mensagens de texto (JSON) são aceitas.');
      let mensagem;
      try {
        mensagem = JSON.parse(dados.toString());
      } catch {
        return erro(ws, 'JSON inválido.');
      }
      if (!mensagem || typeof mensagem !== 'object' || typeof mensagem.type !== 'string') {
        return erro(ws, 'Mensagem inválida: campo "type" ausente.');
      }
      tratarMensagem(ws, mensagem);
    });

    ws.on('close', (codigo) => info(`- conexão encerrada ${origem} (código ${codigo}, total: ${wss.clients.size})`));
    ws.on('error', (err) => info(`erro na conexão ${origem}: ${err.message}`));
  });

  // Heartbeat: ping WebSocket periódico; derruba conexões que não respondem com pong.
  // (Também aparece no Wireshark como quadros de controle ping/pong.)
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);

  wss.on('close', () => clearInterval(heartbeat));
  wss.on('error', (err) => log(`Erro no servidor: ${err.message}`));

  function encerrar() {
    return new Promise((resolve) => {
      clearInterval(heartbeat);
      store.flush();
      for (const ws of wss.clients) ws.close(1001, 'Servidor encerrando');
      wss.close(() => resolve());
    });
  }

  return { wss, store, encerrar };
}

module.exports = { criarServidor };

if (require.main === module) {
  const servidor = criarServidor();
  servidor.wss.on('listening', () => {
    log(`Servidor WebSocket ouvindo em ws://${HOST}:${PORT}`);
    log(DATA_FILE ? `Persistência: ${DATA_FILE}` : 'Persistência desativada (apenas memória)');
  });
  servidor.wss.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      log(`A porta ${PORT} já está em uso. Feche o outro processo ou use PORT=<outra porta>.`);
      process.exit(1);
    }
  });

  const sair = () => {
    log('Encerrando…');
    servidor.encerrar().then(() => process.exit(0));
  };
  process.on('SIGINT', sair);
  process.on('SIGTERM', sair);
}
