import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarCheck, ChartNoAxesColumnIncreasing, ClipboardList, HeartHandshake, MessageSquareText, UserRoundCheck } from 'lucide-react';
import './styles.css';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api';

const painPointOptions = [
  { value: 'shoulder_neck', label: '肩颈' },
  { value: 'lower_back', label: '腰背' },
  { value: 'legs', label: '腿部' },
  { value: 'sleep', label: '睡眠' },
  { value: 'full_body', label: '全身疲劳' }
];

const statusLabels = {
  booked: '已预约',
  arrived: '已到店',
  cancelled: '已取消',
  no_show: '爽约',
  completed: '已完成'
};

function App() {
  const [activeTab, setActiveTab] = useState('booking');
  const [stores, setStores] = useState([]);
  const [services, setServices] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [reviewAppointmentId, setReviewAppointmentId] = useState('');

  async function refreshOperationalData() {
    const [appointmentList, followupList, dashboardData] = await Promise.all([
      api('/staff/appointments/today'),
      api('/followups'),
      api('/dashboard')
    ]);
    setAppointments(appointmentList);
    setFollowups(followupList);
    setDashboard(dashboardData);
  }

  useEffect(() => {
    Promise.all([api('/stores'), api('/services')]).then(([storeList, serviceList]) => {
      setStores(storeList);
      setServices(serviceList);
    });
    refreshOperationalData();
  }, []);

  const tabs = [
    { id: 'booking', label: '预约', icon: CalendarCheck },
    { id: 'staff', label: '门店', icon: ClipboardList },
    { id: 'review', label: '评价', icon: MessageSquareText },
    { id: 'followup', label: '复购', icon: HeartHandshake },
    { id: 'dashboard', label: '看板', icon: ChartNoAxesColumnIncreasing }
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Easy!Appointments + 增长层</p>
          <h1>平价连锁 SPA 门店增长中台</h1>
        </div>
      </header>

      <main className="page">
        {activeTab === 'booking' && (
          <BookingPage
            stores={stores}
            services={services}
            onCreated={(appointment) => {
              setReviewAppointmentId(appointment.id);
              refreshOperationalData();
              setActiveTab('staff');
            }}
          />
        )}
        {activeTab === 'staff' && (
          <StaffPage
            appointments={appointments}
            services={services}
            onChanged={refreshOperationalData}
            onReview={(id) => {
              setReviewAppointmentId(id);
              setActiveTab('review');
            }}
          />
        )}
        {activeTab === 'review' && (
          <ReviewPage appointmentId={reviewAppointmentId} appointments={appointments} onSubmitted={refreshOperationalData} />
        )}
        {activeTab === 'followup' && <FollowupPage followups={followups} onChanged={refreshOperationalData} />}
        {activeTab === 'dashboard' && <DashboardPage dashboard={dashboard} />}
      </main>

      <nav className="bottom-nav">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              className={activeTab === tab.id ? 'nav-item active' : 'nav-item'}
              onClick={() => setActiveTab(tab.id)}
              title={tab.label}
            >
              <Icon size={20} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function BookingPage({ stores, services, onCreated }) {
  const [form, setForm] = useState({
    storeId: '',
    painPoints: ['shoulder_neck'],
    budgetLevel: 'low',
    availableMinutes: 60,
    serviceId: '',
    appointmentTime: defaultAppointmentTime(),
    name: '',
    phone: '',
    wechatId: ''
  });
  const [recommendations, setRecommendations] = useState([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!form.storeId && stores.length > 0) {
      setForm((current) => ({ ...current, storeId: stores[0].id }));
    }
  }, [stores, form.storeId]);

  async function getRecommendations() {
    const result = await api('/recommendations', {
      method: 'POST',
      body: {
        storeId: form.storeId,
        painPoints: form.painPoints,
        budgetLevel: form.budgetLevel,
        availableMinutes: Number(form.availableMinutes)
      }
    });
    setRecommendations(result);
    if (result[0]) {
      setForm((current) => ({ ...current, serviceId: result[0].serviceId }));
    }
  }

  async function submitAppointment(event) {
    event.preventDefault();
    const result = await api('/appointments', {
      method: 'POST',
      body: {
        customer: {
          name: form.name,
          phone: form.phone,
          wechatId: form.wechatId
        },
        intake: {
          storeId: form.storeId,
          painPoints: form.painPoints,
          budgetLevel: form.budgetLevel,
          availableMinutes: Number(form.availableMinutes)
        },
        serviceId: form.serviceId,
        appointmentTime: new Date(form.appointmentTime).toISOString()
      }
    });
    setMessage('预约已提交');
    onCreated(result.appointment);
  }

  function togglePainPoint(value) {
    setForm((current) => {
      const exists = current.painPoints.includes(value);
      const next = exists ? current.painPoints.filter((item) => item !== value) : [...current.painPoints, value];
      return { ...current, painPoints: next.length ? next : [value] };
    });
  }

  return (
    <section className="screen">
      <SectionTitle icon={UserRoundCheck} title="用户预约" subtitle="填写身体状态后推荐 1-2 个项目" />
      <form className="form-stack" onSubmit={submitAppointment}>
        <label>
          门店
          <select value={form.storeId} onChange={(event) => setForm({ ...form, storeId: event.target.value })}>
            {stores.map((store) => (
              <option key={store.id} value={store.id}>{store.name}</option>
            ))}
          </select>
        </label>

        <div>
          <p className="field-label">主要问题</p>
          <div className="chips">
            {painPointOptions.map((item) => (
              <button
                type="button"
                key={item.value}
                className={form.painPoints.includes(item.value) ? 'chip selected' : 'chip'}
                onClick={() => togglePainPoint(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-fields">
          <label>
            预算
            <select value={form.budgetLevel} onChange={(event) => setForm({ ...form, budgetLevel: event.target.value })}>
              <option value="low">129 元以内</option>
              <option value="medium">199 元以内</option>
              <option value="high">舒适优先</option>
            </select>
          </label>
          <label>
            可用时间
            <select value={form.availableMinutes} onChange={(event) => setForm({ ...form, availableMinutes: event.target.value })}>
              <option value={60}>60 分钟</option>
              <option value={90}>90 分钟</option>
              <option value={120}>120 分钟</option>
            </select>
          </label>
        </div>

        <button type="button" className="secondary-button" onClick={getRecommendations}>生成推荐</button>

        {recommendations.length > 0 && (
          <div className="item-list">
            {recommendations.map((item) => (
              <label className="select-card" key={item.serviceId}>
                <input
                  type="radio"
                  checked={form.serviceId === item.serviceId}
                  onChange={() => setForm({ ...form, serviceId: item.serviceId })}
                />
                <span>
                  <strong>{item.serviceName}</strong>
                  <small>{item.durationMinutes} 分钟 / ¥{item.price} / {item.reason}</small>
                </span>
              </label>
            ))}
          </div>
        )}

        {recommendations.length === 0 && (
          <label>
            项目
            <select value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value })}>
              <option value="">请选择</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>{service.name}</option>
              ))}
            </select>
          </label>
        )}

        <label>
          预约时间
          <input type="datetime-local" value={form.appointmentTime} onChange={(event) => setForm({ ...form, appointmentTime: event.target.value })} />
        </label>

        <div className="inline-fields">
          <label>
            姓名
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label>
            手机号
            <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required />
          </label>
        </div>

        <label>
          微信号
          <input value={form.wechatId} onChange={(event) => setForm({ ...form, wechatId: event.target.value })} />
        </label>

        <button className="primary-button" disabled={!form.serviceId}>提交预约</button>
        {message && <p className="success-text">{message}</p>}
      </form>
    </section>
  );
}

function StaffPage({ appointments, services, onChanged, onReview }) {
  async function updateStatus(id, status) {
    await api(`/staff/appointments/${id}/status`, { method: 'PATCH', body: { status } });
    onChanged();
  }

  return (
    <section className="screen">
      <SectionTitle icon={ClipboardList} title="门店后台" subtitle="处理今日预约、到店和完成记录" />
      <div className="item-list">
        {appointments.length === 0 && <EmptyState text="暂无今日预约，先从预约页提交一条记录" />}
        {appointments.map((appointment) => (
          <article className="record-card" key={appointment.id}>
            <div>
              <strong>{appointment.customer?.name} · {appointment.service?.name}</strong>
              <small>{appointment.store?.name} / {formatDateTime(appointment.appointmentTime)}</small>
              <small>状态：{statusLabels[appointment.status]}</small>
            </div>
            <div className="action-row">
              <IconButton label="到店" onClick={() => updateStatus(appointment.id, 'arrived')} />
              <IconButton label="完成" onClick={() => updateStatus(appointment.id, 'completed')} />
              <IconButton label="评价" onClick={() => onReview(appointment.id)} />
            </div>
            <ServiceRecord appointment={appointment} services={services} onChanged={onChanged} />
          </article>
        ))}
      </div>
    </section>
  );
}

function ServiceRecord({ appointment, services, onChanged }) {
  const [staffNote, setStaffNote] = useState(appointment.staffNote || '');
  const [serviceId, setServiceId] = useState(appointment.serviceId);

  async function save() {
    await api(`/staff/appointments/${appointment.id}/service-record`, {
      method: 'PATCH',
      body: { serviceId, staffNote }
    });
    onChanged();
  }

  return (
    <div className="service-record">
      <select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
        {services.map((service) => (
          <option key={service.id} value={service.id}>{service.name}</option>
        ))}
      </select>
      <input value={staffNote} onChange={(event) => setStaffNote(event.target.value)} placeholder="用户备注" />
      <button type="button" onClick={save}>保存</button>
    </div>
  );
}

function ReviewPage({ appointmentId, appointments, onSubmitted }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');

  const appointment = useMemo(
    () => appointments.find((item) => item.id === appointmentId) || appointments[0],
    [appointments, appointmentId]
  );

  async function submit(event) {
    event.preventDefault();
    if (!appointment) return;
    const review = await api('/reviews', {
      method: 'POST',
      body: { appointmentId: appointment.id, rating: Number(rating), comment }
    });
    setMessage(review.complaintRisk ? '已标记投诉风险' : '评价已记录，可引导下次预约和转介绍');
    onSubmitted();
  }

  return (
    <section className="screen">
      <SectionTitle icon={MessageSquareText} title="服务评价" subtitle="低于 4 分自动标记投诉风险" />
      {!appointment && <EmptyState text="暂无可评价预约" />}
      {appointment && (
        <form className="form-stack" onSubmit={submit}>
          <div className="summary-line">
            <strong>{appointment.customer?.name}</strong>
            <span>{appointment.service?.name}</span>
          </div>
          <label>
            评分
            <input type="range" min="1" max="5" value={rating} onChange={(event) => setRating(event.target.value)} />
            <span className="rating-text">{rating} 分</span>
          </label>
          <label>
            评价内容
            <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows="4" />
          </label>
          <button className="primary-button">提交评价</button>
          {message && <p className={Number(rating) < 4 ? 'danger-text' : 'success-text'}>{message}</p>}
        </form>
      )}
    </section>
  );
}

function FollowupPage({ followups, onChanged }) {
  async function finishTask(id) {
    await api(`/followups/${id}`, { method: 'PATCH', body: { status: 'done', note: '已人工跟进' } });
    onChanged();
  }

  return (
    <section className="screen">
      <SectionTitle icon={HeartHandshake} title="复购提醒" subtitle="服务后第 7、14、30 天生成待触达任务" />
      <div className="item-list">
        {followups.length === 0 && <EmptyState text="暂无待跟进任务，完成服务后会自动生成" />}
        {followups.map((task) => (
          <article className="record-card compact" key={task.id}>
            <div>
              <strong>{task.customer?.name} · 第 {task.dayOffset} 天</strong>
              <small>{task.customer?.phone} / 到期日 {task.dueDate}</small>
            </div>
            <button className="secondary-button small" onClick={() => finishTask(task.id)}>已跟进</button>
          </article>
        ))}
      </div>
    </section>
  );
}

function DashboardPage({ dashboard }) {
  if (!dashboard) return <section className="screen"><EmptyState text="看板加载中" /></section>;
  const metrics = [
    ['今日预约数', dashboard.todayAppointmentCount],
    ['到店率', `${Math.round(dashboard.arrivalRate * 100)}%`],
    ['完成服务数', dashboard.completedServiceCount],
    ['平均评分', dashboard.averageRating],
    ['30天复购率', `${Math.round(dashboard.repurchaseRate30d * 100)}%`]
  ];

  return (
    <section className="screen">
      <SectionTitle icon={ChartNoAxesColumnIncreasing} title="数据看板" subtitle="门店经营和增长指标" />
      <div className="metric-grid">
        {metrics.map(([label, value]) => (
          <div className="metric-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <Ranking title="门店预约排行" items={dashboard.storeRanking} />
      <Ranking title="项目预约排行" items={dashboard.serviceRanking} />
    </section>
  );
}

function Ranking({ title, items }) {
  return (
    <div className="ranking">
      <h2>{title}</h2>
      {items.length === 0 && <EmptyState text="暂无排行数据" />}
      {items.map((item, index) => (
        <div className="ranking-row" key={item.id}>
          <span>{index + 1}. {item.name}</span>
          <strong>{item.count}</strong>
        </div>
      ))}
    </div>
  );
}

function SectionTitle({ icon: Icon, title, subtitle }) {
  return (
    <div className="section-title">
      <Icon size={24} />
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function IconButton({ label, onClick }) {
  return <button className="secondary-button small" onClick={onClick}>{label}</button>;
}

function EmptyState({ text }) {
  return <p className="empty-state">{text}</p>;
}

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '请求失败' }));
    throw new Error(error.message);
  }
  return response.json();
}

function defaultAppointmentTime() {
  const date = new Date();
  date.setHours(date.getHours() + 2, 0, 0, 0);
  return date.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

createRoot(document.getElementById('root')).render(<App />);
