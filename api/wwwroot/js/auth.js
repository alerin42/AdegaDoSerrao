/**
 * ADEGA DO SERRÃO — Auth Service
 * Usa AuthRepo (fetch real) em vez de array em memória.
 */
'use strict';
import { Security, EventBus, Router, Toast } from './utils.js';
import { AuthRepo, UserRepo, setToken, clearToken } from './db.js';

/* ══════════════════════════════════════════════════════════════
   SESSION
══════════════════════════════════════════════════════════════ */
export const Session = (() => {
  let _user  = null;
  let _timer = null;
  const TIMEOUT = 8 * 60 * 60 * 1000;
  const WARN    = 5 * 60 * 1000;

  // Sincroniza logout entre abas
  let _bc = null;
  try {
    _bc = new BroadcastChannel('adega_auth');
    _bc.onmessage = e => { if (e.data === 'logout' && _user) _doLogout(false); };
  } catch(_) {}

  // API devolveu 401 — sessão expirada
  window.addEventListener('adega:unauthorized', () => _doLogout(false));

  function _doLogout(broadcast = true) {
    _user = null;
    clearToken();
    clearTimeout(_timer);
    if (broadcast) _bc?.postMessage('logout');
    EventBus.emit('auth:logout');
    Router.goScreen('s-home');
    Toast.info('👋 Sessão encerrada');
  }

  function _resetTimer() {
    clearTimeout(_timer);
    _timer = setTimeout(() => {
      Toast.warn('⏱ Sessão expira em 5 minutos por inatividade');
      _timer = setTimeout(() => _doLogout(), WARN);
    }, TIMEOUT - WARN);
  }

  ['click','keydown','touchstart'].forEach(ev =>
    document.addEventListener(ev, () => { if (_user) _resetTimer(); }, { passive: true })
  );

  return {
    get user()    { return _user ? { ..._user } : null; },
    get isAdmin() { return _user?.perfil === 'admin'; },
    get isCaixa() { return ['admin','caixa'].includes(_user?.perfil); },
    get caixaId() { return _user?._caixaId ?? null; },

    set(user, token, caixaId = null) {
      _user = { ...user, _caixaId: caixaId };
      setToken(token);
      _resetTimer();
      EventBus.emit('auth:login', { ..._user });
    },

    setCaixaId(id) { if (_user) _user._caixaId = id; },
    logout() { _doLogout(true); },
  };
})();

/* ══════════════════════════════════════════════════════════════
   LOGIN SCREEN
══════════════════════════════════════════════════════════════ */
export async function initLoginScreen() {
  // Carrega usuários da API para montar a grade visual
  // Se a API não estiver no ar, exibe formulário manual
  let users = [];
  try {
    users = await UserRepo.getAll();
  } catch(_) {
    // API offline — renderiza grid vazio com formulário de senha manual
  }

  const grid = document.getElementById('login-users');
  let selectedUser = null;

  _renderUsers(users);

  function _renderUsers(list) {
    grid.innerHTML = '';
    list.forEach(u => {
      // Mapeia campos da API (apelido/nome/perfil) para o formato visual
      const btn = document.createElement('div');
      btn.className = `lu-btn${u.perfil === 'admin' ? ' admin' : ''}`;
      btn.dataset.id = u.usuarioId ?? u.id;
      btn.innerHTML = `
        <div class="lu-emo">${Security.esc(u.emoji || '👤')}</div>
        <div class="lu-name">${Security.esc(u.apelido || u.nome || u.name)}</div>
        <div class="lu-role">${_roleLabel(u.perfil || u.role)}</div>`;
      btn.onclick = () => _selectUser(u);
      grid.appendChild(btn);
    });
  }

  function _selectUser(u) {
    selectedUser = u;
    grid.querySelectorAll('.lu-btn').forEach(b =>
      b.classList.toggle('sel', String(b.dataset.id) === String(u.usuarioId ?? u.id))
    );
    const inp = document.getElementById('login-pwd');
    inp.value = '';
    inp.focus();
    document.getElementById('login-err').textContent = '';
    document.getElementById('login-pwd-wrap').style.display = '';
    document.getElementById('login-btn').style.display      = '';
  }

  async function doLogin() {
    if (!selectedUser) { Toast.warn('Selecione um usuário'); return; }

    const RATE_KEY = `login_${selectedUser.usuarioId ?? selectedUser.id}`;
    if (!Security.checkRate(RATE_KEY)) {
      document.getElementById('login-err').textContent =
        'Muitas tentativas. Aguarde 2 minutos.';
      return;
    }

    const pwd = document.getElementById('login-pwd').value;
    if (!pwd) { document.getElementById('login-err').textContent = 'Digite a senha'; return; }

    try {
      const apelido  = selectedUser.apelido || selectedUser.nome || selectedUser.name;
      const result   = await AuthRepo.login(apelido, pwd);

      Security.clearRate(RATE_KEY);
      document.getElementById('login-err').textContent = '';
      // result = { token, usuario }
      Session.set(result.usuario ?? result, result.token ?? result);
      Toast.success(`Bem-vindo, ${apelido}! 🍷`);
    } catch(e) {
      const rem = Security.remaining(`login_${selectedUser.usuarioId ?? selectedUser.id}`);
      document.getElementById('login-err').textContent =
        `${e.message} · ${rem} tentativa(s) restante(s)`;
      document.getElementById('login-pwd').value = '';
    }
  }

  // Novo usuário inline
  let _showNewUser = false;
  document.getElementById('btn-new-user')?.addEventListener('click', () => {
    _showNewUser = !_showNewUser;
    document.getElementById('new-user-form').style.display = _showNewUser ? '' : 'none';
  });

  document.getElementById('btn-create-user')?.addEventListener('click', async () => {
    const name  = document.getElementById('nu-name').value.trim();
    const emoji = document.getElementById('nu-emoji').value.trim() || '👤';
    const role  = document.getElementById('nu-role').value;
    const pwd   = document.getElementById('nu-pwd').value;
    const pwd2  = document.getElementById('nu-pwd2').value;

    if (!name)          { Toast.error('Nome obrigatório'); return; }
    if (pwd.length < 6) { Toast.error('Senha mínima: 6 caracteres'); return; }
    if (pwd !== pwd2)   { Toast.error('Senhas não coincidem'); return; }

    try {
      const user    = await UserRepo.create({ name, emoji, role, senha: pwd });
      users.push(user);
      _renderUsers(users);
      document.getElementById('new-user-form').style.display = 'none';
      _showNewUser = false;
      ['nu-name','nu-emoji','nu-pwd','nu-pwd2'].forEach(id => {
        const el = document.getElementById(id); if(el) el.value = '';
      });
      Toast.success(`✅ Usuário ${name} criado`);
    } catch(e) { Toast.error(e.message); }
  });

  document.getElementById('login-btn')?.addEventListener('click', doLogin);
  document.getElementById('login-pwd')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doLogin();
  });

  document.getElementById('login-pwd-wrap').style.display = 'none';
  document.getElementById('login-btn').style.display      = 'none';
}

function _roleLabel(r) {
  return { admin:'Administrador', caixa:'Op. de Caixa', estoque:'Estoque' }[r] || r;
}
