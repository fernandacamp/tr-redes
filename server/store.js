'use strict';

const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const statuses = new Set(['pendente', 'em_andamento', 'concluida']);

function validate(task) {
  if (typeof task?.title !== 'string' || !task.title.trim() || task.title.length > 120) {
    return 'O título deve ter de 1 a 120 caracteres.';
  }
  if (typeof task.description !== 'string') return 'A descrição deve ser um texto.';
  if (!statuses.has(task.status)) return 'Status inválido.';
  return null;
}

class TaskStore {
  constructor(dataFile) {
    this.dataFile = dataFile;
    this.tasks = new Map();
    if (dataFile && fs.existsSync(dataFile)) {
      const tasks = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      this.tasks = new Map(tasks.map(task => [task.id, task]));
    }
  }

  list() {
    return [...this.tasks.values()];
  }

  create(task) {
    const message = validate(task);
    if (message) return { ok: false, message };
    return this.saveTask(randomUUID(), task);
  }

  update(task) {
    if (!this.tasks.has(task?.id)) return { ok: false, message: 'Tarefa não encontrada.' };
    const message = validate(task);
    if (message) return { ok: false, message };
    return this.saveTask(task.id, task);
  }

  delete(id) {
    if (!this.tasks.has(id)) return { ok: false, message: 'Tarefa não encontrada.' };
    const tasks = new Map(this.tasks);
    tasks.delete(id);
    return this.commit(tasks, { ok: true, id });
  }

  flush() {
    this.write(this.tasks);
  }

  saveTask(id, { title, description, status }) {
    const task = { id, title, description, status };
    const tasks = new Map(this.tasks);
    tasks.set(id, task);
    return this.commit(tasks, { ok: true, task });
  }

  commit(tasks, result) {
    try {
      this.write(tasks);
    } catch {
      return { ok: false, message: 'Não foi possível salvar as tarefas.' };
    }
    this.tasks = tasks;
    return result;
  }

  write(tasks) {
    if (!this.dataFile) return;
    fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
    const temporaryFile = `${this.dataFile}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify([...tasks.values()], null, 2));
    fs.renameSync(temporaryFile, this.dataFile);
  }
}

module.exports = { TaskStore };
