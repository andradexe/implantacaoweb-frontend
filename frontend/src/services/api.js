import seed from './demo-data.json';

// API simulada localmente. Nenhuma requisição é enviada a um backend e
// nenhuma informação é gravada em banco de dados.
const state = {
  users: seed.users.map((u) => ({ ...u, is_active: Boolean(u.is_active) })),
  clients: seed.clients.map((c) => ({ ...c })),
  appointments: seed.appointments.map((a) => ({ ...a })),
  implementations: seed.implementations.map((i) => ({ ...i })),
};

const currentUser = () => state.users[0] || {
  id: 1, name: 'Usuário Demonstrativo', role: 'supervisor', color_hex: '#0B304B'
};
const today = () => new Date().toISOString().slice(0, 10);
const queryOf = (path) => new URLSearchParams(path.split('?')[1] || '');
const routeOf = (path) => path.split('?')[0].replace(/^\/api/, '');
const copy = (value) => JSON.parse(JSON.stringify(value));

function clientView(client) {
  const related = state.implementations.filter((i) => i.client_id === client.id);
  const upcoming = state.appointments.filter((a) => a.client_id === client.id && a.appointment_date >= today() && !['cancelado', 'concluido'].includes(a.status));
  return {
    ...client,
    cnpj_formatted: String(client.cnpj || '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'),
    implementations_count: related.length,
    trainings_count: related.filter((i) => Boolean(i.training_done)).length,
    upcoming_appointments_count: upcoming.length,
    last_implementation_date: related.map((i) => i.implementation_date).sort().at(-1) || null,
  };
}
function userView(user) {
  return { ...user, is_active: Boolean(user.is_active) };
}
function appointmentView(a) {
  const client = state.clients.find((c) => c.id === a.client_id) || {};
  const user = state.users.find((u) => u.id === a.implementer_id) || {};
  return { ...a, client_name: client.nome_fantasia, client_segment: client.segment, implementer_name: user.name, implementer_color: user.color_hex };
}
function implementationView(i) {
  const client = state.clients.find((c) => c.id === i.client_id) || {};
  const user = state.users.find((u) => u.id === i.implementer_id) || {};
  return {
    ...i,
    client_nome_fantasia: client.nome_fantasia,
    client_name: client.nome_fantasia,
    client_cnpj: client.cnpj,
    client_cnpj_formatted: clientView(client).cnpj_formatted,
    cnpj_formatted: clientView(client).cnpj_formatted,
    client_razao_social: client.razao_social,
    client_segment: client.segment,
    client_city: client.city,
    client_state: client.state,
    client_contact_name: client.contact_name,
    client_contact_phone: client.contact_phone,
    training_audience: Array.isArray(i.training_audience) ? i.training_audience : JSON.parse(i.training_audience || '[]'),
    modules_presented: Array.isArray(i.modules_presented) ? i.modules_presented : JSON.parse(i.modules_presented || '[]'),
    implementer_name: user.name,
    implementer_color: user.color_hex,
  };
}

function dashboard() {
  const impl = state.implementations;
  const activeAppointments = state.appointments.filter((a) => a.appointment_date >= today() && ['agendado', 'em_andamento', 'pendente'].includes(a.status));
  const month = today().slice(0, 7);
  const byUser = state.users.map((u) => {
    const list = impl.filter((i) => i.implementer_id === u.id);
    return { id: u.id, name: u.name, color_hex: u.color_hex, total: list.length, completed_total: list.filter((i) => Boolean(i.completed)).length, trainings_total: list.filter((i) => Boolean(i.training_done)).length };
  });
  const periods = [...new Set(impl.map((i) => String(i.implementation_date).slice(0, 7)))].sort();
  const segments = [...new Set(state.clients.map((c) => c.segment))].map((segment) => ({ segment, total: impl.filter((i) => state.clients.find((c) => c.id === i.client_id)?.segment === segment).length })).filter((x) => x.total);
  return {
    kpis: {
      total_implementations: impl.length,
      month_implementations: impl.filter((i) => String(i.implementation_date).startsWith(month)).length,
      scheduled_appointments: activeAppointments.length,
      pending_implementations: impl.filter((i) => i.status === 'pendente' || Boolean(i.has_pending_issues)).length,
      trainings_done: impl.filter((i) => Boolean(i.training_done)).length,
      total_reschedules: impl.reduce((n, i) => n + Number(i.reschedule_count || 0), 0) + state.appointments.reduce((n, a) => n + Number(a.reschedule_count || 0), 0),
      delayed_attendances: impl.filter((i) => Boolean(i.client_delayed) || Boolean(i.implementer_delayed)).length,
    },
    upcoming_appointments: activeAppointments.sort((a,b) => a.appointment_date.localeCompare(b.appointment_date)).slice(0,6).map(appointmentView),
    recent_implementations: [...impl].sort((a,b) => b.implementation_date.localeCompare(a.implementation_date)).slice(0,6).map(implementationView),
    by_implementer: byUser,
    by_period: periods.slice(-12).map((period) => { const list = impl.filter((i) => String(i.implementation_date).startsWith(period)); return { period, total: list.length, completed_total: list.filter((i) => Boolean(i.completed)).length }; }),
    by_segment: segments,
  };
}
function telemetry() {
  const rows = state.implementations.map(implementationView);
  const completed = rows.filter((r) => Boolean(r.completed)).length;
  const training = rows.filter((r) => Boolean(r.training_done));
  const presencial = rows.filter((r) => r.attendance_type === 'presencial').length;
  const remoto = rows.filter((r) => r.attendance_type === 'remoto').length;
  return {
    summary: {
      total_implementations: rows.length, completed_count: completed,
      completion_rate: rows.length ? Math.round(completed / rows.length * 100) : 0,
      trainings_done: training.length,
      total_people_trained: training.reduce((n, r) => n + Number(r.trained_people_count || 0), 0),
      client_delays: rows.filter((r) => Boolean(r.client_delayed)).length,
      client_delay_rate: rows.length ? Math.round(rows.filter((r) => Boolean(r.client_delayed)).length / rows.length * 100) : 0,
      implementer_delays: rows.filter((r) => Boolean(r.implementer_delayed)).length,
      total_reschedules: rows.reduce((n, r) => n + Number(r.reschedule_count || 0), 0),
      avg_duration_minutes: rows.length ? Math.round(rows.reduce((n,r) => n + Number(r.duration_minutes || 0),0)/rows.length) : 0,
      presencial_count: presencial, remoto_count: remoto,
    },
    by_implementer: state.users.map((u) => ({ id: u.id, name: u.name, total: rows.filter((r) => r.implementer_id === u.id).length })),
    by_segment: [...new Set(state.clients.map((c) => c.segment))].map((segment) => ({ segment, total: rows.filter((r) => r.client_segment === segment).length })),
    reschedule_reasons: [], records: rows,
  };
}

async function request(path, options = {}) {
  const method = options.method || 'GET';
  const body = options.body ? JSON.parse(options.body) : {};
  const route = routeOf(path);
  const params = queryOf(path);
  const parts = route.split('/').filter(Boolean);
  const id = Number(parts[1]);

  if (route === '/auth/login' || route === '/auth/me') return { token: 'demo-session', user: currentUser() };
  if (route === '/auth/password') return { success: true };
  if (route === '/dashboard/overview') return dashboard();
  if (route === '/reports/telemetry') return telemetry();
  if (route === '/reports/export') {
    const rows = telemetry().records;
    const header = 'ID,Data,Cliente,Segmento,Implantador,Situação,Atendimento';
    const csv = [header, ...rows.map((r) => [r.id,r.implementation_date,r.client_name,r.client_segment,r.implementer_name,r.status,r.attendance_type].map((v) => `"${String(v ?? '').replaceAll('"','""')}"`).join(','))].join('\n');
    return new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  }
  if (route === '/users' && method === 'GET') return { users: state.users.filter((u) => params.get('includeInactive') === 'true' || u.is_active).map(userView) };
  if (route === '/clients' && method === 'GET') {
    let clients = state.clients.map(clientView);
    const search = (params.get('search') || '').toLowerCase();
    if (search) clients = clients.filter((c) => [c.nome_fantasia,c.razao_social,c.cnpj,c.city].some((v) => String(v || '').toLowerCase().includes(search)));
    if (params.get('segment') && params.get('segment') !== 'todos') clients = clients.filter((c) => c.segment === params.get('segment'));
    return { clients };
  }
  if (route === '/appointments' && method === 'GET') {
    let appointments = state.appointments.map(appointmentView);
    if (params.get('start_date')) appointments = appointments.filter((a) => a.appointment_date >= params.get('start_date'));
    if (params.get('end_date')) appointments = appointments.filter((a) => a.appointment_date <= params.get('end_date'));
    if (params.get('implementer_id')) appointments = appointments.filter((a) => String(a.implementer_id) === params.get('implementer_id'));
    return { appointments };
  }
  if (route === '/implementations' && method === 'GET') {
    let implementations = state.implementations.map(implementationView);
    if (params.get('implementer_id') && params.get('implementer_id') !== 'todos') implementations = implementations.filter((i) => String(i.implementer_id) === params.get('implementer_id'));
    if (params.get('segment') && params.get('segment') !== 'todos') implementations = implementations.filter((i) => i.client_segment === params.get('segment'));
    if (params.get('status') && params.get('status') !== 'todos') implementations = implementations.filter((i) => i.status === params.get('status'));
    if (params.get('attendance_type') && params.get('attendance_type') !== 'todos') implementations = implementations.filter((i) => i.attendance_type === params.get('attendance_type'));
    if (params.get('search')) implementations = implementations.filter((i) => `${i.client_name} ${i.client_cnpj}`.toLowerCase().includes(params.get('search').toLowerCase()));
    return { implementations };
  }
  if (route === '/notifications') return { count: 0, notifications: [] };
  if (route.startsWith('/appointments/conflicts/check')) return { availableSlots: ['09:00','10:00','11:00','14:00','15:00','16:00'] };
  if (parts[0] === 'clients' && parts[1] && method === 'GET') {
    const client = state.clients.find((c) => c.id === id);
    if (!client) return { client: null, implementations: [], appointments: [] };
    return { client: clientView(client), implementations: state.implementations.filter((i) => i.client_id === id).map(implementationView), appointments: state.appointments.filter((a) => a.client_id === id).map(appointmentView) };
  }
  if (parts[0] === 'implementations' && parts[1] && method === 'GET') { const item = state.implementations.find((i) => i.id === id); return { implementation: item ? implementationView(item) : null, history: seed.implementation_history.filter((h) => h.implementation_id === id) }; }
  if (parts[0] === 'appointments' && parts[1] && method === 'GET') return { appointment: appointmentView(state.appointments.find((a) => a.id === id) || {}), history: [] };

  if (method === 'POST' && parts[0] === 'clients') {
    const item = { ...body, id: Math.max(0,...state.clients.map((x) => x.id))+1, created_by: currentUser().id, created_at: new Date().toISOString() };
    state.clients.push(item); return { client: clientView(item) };
  }
  if (method === 'POST' && parts[0] === 'appointments') {
    const item = { ...body, id: Math.max(0,...state.appointments.map((x) => x.id))+1, status: body.status || 'agendado', reschedule_count: 0 };
    state.appointments.push(item); return { appointment: appointmentView(item) };
  }
  if (method === 'POST' && parts[0] === 'implementations') {
    const item = { ...body, id: Math.max(0,...state.implementations.map((x) => x.id))+1, status: body.status || 'concluido' };
    state.implementations.push(item); return { implementation: implementationView(item) };
  }
  if (method === 'POST' && parts[0] === 'users') {
    const item = { ...body, id: Math.max(0,...state.users.map((x) => x.id))+1, is_active: true };
    state.users.push(item); return { user: userView(item) };
  }
  if (method === 'PUT' && parts[0] === 'clients') {
    const index = state.clients.findIndex((x) => x.id === id);
    if (index >= 0) state.clients[index] = { ...state.clients[index], ...body };
    return { client: clientView(state.clients[index] || body) };
  }
  if (method === 'PUT' && parts[0] === 'users') {
    const index = state.users.findIndex((x) => x.id === id);
    if (index >= 0) state.users[index] = { ...state.users[index], ...body };
    return { user: userView(state.users[index] || { ...currentUser(), ...body }) };
  }
  if (method === 'PUT' && parts[0] === 'appointments') {
    const index = state.appointments.findIndex((x) => x.id === id);
    if (index >= 0) state.appointments[index] = { ...state.appointments[index], ...body };
    return { appointment: appointmentView(state.appointments[index] || body) };
  }
  if (method === 'PUT' && parts[0] === 'implementations') {
    const index = state.implementations.findIndex((x) => x.id === id);
    if (index >= 0) state.implementations[index] = { ...state.implementations[index], ...body };
    return { implementation: implementationView(state.implementations[index] || body) };
  }
  if (method === 'DELETE' && parts[0] === 'implementations') {
    state.implementations = state.implementations.filter((x) => x.id !== id); return { success: true };
  }
  if (parts[0] === 'appointments' && parts[2] === 'reschedule') return { success: true };
  if (parts[0] === 'appointments' && parts[2] === 'cancel') return { success: true };
  return {};
}

export function getStoredToken() { return 'demo-session'; }
export function setStoredSession() {}
export function clearStoredSession() {}
export function getStoredUser() { return currentUser(); }
export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body || {}) }),
  put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body || {}) }),
  delete: (path) => request(path, { method: 'DELETE' }),
  download: (path) => request(path),
};
