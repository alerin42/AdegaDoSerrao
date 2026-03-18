/**
 * ADEGA DO SERRÃO — Users Management
 */
'use strict';
import { Security, Toast, openModal, closeModal, confirm } from './utils.js';
import { UserRepo } from './db.js';
import { Session } from './auth.js';

export function initUsersPage() {
  _bindModals();
  renderUsers();
}

function _bindModals() {
  document.getElementById('btn-new-user-app')?.addEventListener('click',  openCreateUser);
  document.getElementById('btn-save-user')?.addEventListener('click',     saveUser);
  document.getElementById('btn-close-user-modal')?.addEventListener('click',  () => closeModal('ov-user'));
  document.getElementById('btn-cancel-user-modal')?.addEventListener('click', () => closeModal('ov-user'));
}

let _editingUserId = null;

function openCreateUser() {
  if (!Session.isAdmin) { Toast.error('Apenas administradores podem criar usuários'); return; }
  _editingUserId = null;
  document.getElementById('user-modal-title').textContent = 'Novo Usuário';
  ['user-name','user-emoji','user-pwd','user-pwd2'].forEach(id => {
    const el = document.getElementById(id); if(el) el.value = '';
  });
  document.getElementById('user-role').value = 'caixa';
  openModal('ov-user');
  document.getElementById('user-name')?.focus();
}

export function openEditUser(id) {
  if (!Session.isAdmin) { Toast.error('Apenas administradores'); return; }
  const u = UserRepo.getById(id);
  if (!u) return;
  _editingUserId = id;
  document.getElementById('user-modal-title').textContent = 'Editar Usuário';
  document.getElementById('user-name').value  = u.name;
  document.getElementById('user-emoji').value = u.emoji;
  document.getElementById('user-role').value  = u.role;
  document.getElementById('user-pwd').value   = '';
  document.getElementById('user-pwd2').value  = '';
  openModal('ov-user');
}

async function saveUser() {
  const name  = document.getElementById('user-name')?.value.trim();
  const emoji = document.getElementById('user-emoji')?.value.trim() || '👤';
  const role  = document.getElementById('user-role')?.value;
  const pwd   = document.getElementById('user-pwd')?.value;
  const pwd2  = document.getElementById('user-pwd2')?.value;

  if (!name) { Toast.error('Nome obrigatório'); return; }

  try {
    if (_editingUserId) {
      const patch = { name, emoji, role };
      if (pwd) {
        if (pwd.length < 6) { Toast.error('Senha mínima: 6 caracteres'); return; }
        if (pwd !== pwd2)   { Toast.error('Senhas não coincidem'); return; }
        const { Security } = await import('./utils.js');
        patch.pwdHash = await Security.sha256(pwd);
      }
      UserRepo.update(_editingUserId, patch);
      Toast.success('✅ Usuário atualizado');
    } else {
      if (pwd.length < 6)  { Toast.error('Senha mínima: 6 caracteres'); return; }
      if (pwd !== pwd2)    { Toast.error('Senhas não coincidem'); return; }
      const { Security } = await import('./utils.js');
      const pwdHash = await Security.sha256(pwd);
      UserRepo.create({ name, emoji, role, pwdHash });
      Toast.success(`✅ Usuário ${name} criado`);
    }
    closeModal('ov-user');
    renderUsers();
  } catch(e) { Toast.error(e.message); }
}

export function renderUsers() {
  const tbody = document.getElementById('users-tb');
  if (!tbody) return;
  const users = UserRepo.getAll();

  tbody.innerHTML = '';
  users.forEach(u => {
    const roleLabels = { admin:'Administrador', caixa:'Op. de Caixa', estoque:'Estoque' };
    const roleCls    = { admin:'badge-gold', caixa:'badge-green', estoque:'badge-blue' };
    const isSelf     = u.id === Session.user?.id;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <span style="display:inline-flex;align-items:center;gap:8px">
          <span style="font-size:20px">${Security.esc(u.emoji)}</span>
          <span class="td-name">${Security.esc(u.name)}${isSelf ? ' <span class="badge badge-cyan" style="font-size:8px">você</span>' : ''}</span>
        </span>
      </td>
      <td><span class="badge ${roleCls[u.role]||'badge-ghost'}">${roleLabels[u.role]||u.role}</span></td>
      <td class="td-mono">${Security.esc(u.lastAccess)}</td>
      <td class="td-acts">
        <button class="btn btn-blue btn-sm" data-act="edit"   data-id="${u.id}">✏️</button>
        <button class="btn btn-red  btn-sm" data-act="delete" data-id="${u.id}" ${isSelf ? 'disabled title="Não é possível excluir o próprio usuário"' : ''}>🗑</button>
      </td>`;
    tbody.appendChild(tr);
  });

  tbody.onclick = e => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.act === 'edit')   openEditUser(id);
    if (btn.dataset.act === 'delete') deleteUser(id);
  };
}

async function deleteUser(id) {
  const u = UserRepo.getById(id);
  if (!u) return;
  const ok = await confirm('🗑 Excluir usuário', `Excluir "${u.name}"?`, 'Excluir', true);
  if (!ok) return;
  try {
    UserRepo.delete(id);
    Toast.warn(`🗑 Usuário "${u.name}" removido`);
    renderUsers();
  } catch(e) { Toast.error(e.message); }
}
