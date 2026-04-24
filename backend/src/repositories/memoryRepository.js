import crypto from 'node:crypto';

const stores = [
  { id: 'store-001', name: '静安寺店', address: '南京西路 88 号' },
  { id: 'store-002', name: '徐家汇店', address: '漕溪北路 45 号' },
  { id: 'store-003', name: '五角场店', address: '淞沪路 168 号' }
];

const services = [
  { id: 'svc-shoulder-60', name: '肩颈舒缓 60 分钟', price: 99, durationMinutes: 60, tags: ['shoulder'] },
  { id: 'svc-back-75', name: '腰背放松 75 分钟', price: 139, durationMinutes: 75, tags: ['lower_back'] },
  { id: 'svc-leg-60', name: '腿部循环 60 分钟', price: 119, durationMinutes: 60, tags: ['legs'] },
  { id: 'svc-sleep-90', name: '助眠头肩 90 分钟', price: 169, durationMinutes: 90, tags: ['sleep', 'head', 'shoulder'] },
  { id: 'svc-full-90', name: '全身疲劳恢复 90 分钟', price: 199, durationMinutes: 90, tags: ['full_body'] }
];

const technicians = [
  { id: 'tech-001', storeId: 'store-001', name: '李师傅' },
  { id: 'tech-002', storeId: 'store-001', name: '王师傅' },
  { id: 'tech-003', storeId: 'store-002', name: '赵师傅' },
  { id: 'tech-004', storeId: 'store-003', name: '陈师傅' }
];

export function createMemoryRepository() {
  const state = {
    customers: [],
    intakes: [],
    recommendations: [],
    appointments: [],
    reviews: [],
    tags: [],
    followups: []
  };

  return {
    listStores: () => stores,
    listServices: () => services,
    listTechnicians: (storeId) => technicians.filter((item) => !storeId || item.storeId === storeId),
    upsertCustomer(input) {
      const existing = state.customers.find((item) => item.phone === input.phone);
      if (existing) {
        Object.assign(existing, { ...input, updatedAt: now() });
        return existing;
      }
      const customer = { id: id(), ...input, createdAt: now(), updatedAt: now() };
      state.customers.push(customer);
      return customer;
    },
    createIntake(customerId, input) {
      const intake = { id: id(), customerId, ...input, createdAt: now() };
      state.intakes.push(intake);
      return intake;
    },
    getIntake(intakeId) {
      return state.intakes.find((item) => item.id === intakeId);
    },
    saveRecommendations(intakeId, recommendations) {
      recommendations.forEach((item) => {
        state.recommendations.push({ id: id(), intakeId, ...item, createdAt: now() });
      });
    },
    createAppointment(input) {
      const appointment = {
        id: id(),
        ...input,
        technicianId: '',
        status: 'booked',
        staffNote: '',
        createdAt: now(),
        updatedAt: now()
      };
      state.appointments.push(appointment);
      return hydrateAppointment(appointment);
    },
    getAppointment(appointmentId) {
      const appointment = state.appointments.find((item) => item.id === appointmentId);
      if (!appointment) throw Object.assign(new Error('预约不存在'), { status: 404 });
      return appointment;
    },
    listAppointmentsByCustomer(customerId) {
      return state.appointments.filter((item) => item.customerId === customerId);
    },
    listTodayAppointments(storeId) {
      const today = new Date().toISOString().slice(0, 10);
      return state.appointments
        .filter((item) => (!storeId || item.storeId === storeId) && item.appointmentTime.slice(0, 10) === today)
        .map(hydrateAppointment);
    },
    updateAppointmentStatus(appointmentId, status) {
      const appointment = this.getAppointment(appointmentId);
      appointment.status = status;
      appointment.updatedAt = now();
      return hydrateAppointment(appointment);
    },
    updateServiceRecord(appointmentId, input) {
      const appointment = this.getAppointment(appointmentId);
      Object.assign(appointment, input, { updatedAt: now() });
      return hydrateAppointment(appointment);
    },
    createReview(input) {
      const appointment = this.getAppointment(input.appointmentId);
      const review = {
        id: id(),
        ...input,
        customerId: appointment.customerId,
        complaintRisk: input.rating < 4,
        createdAt: now()
      };
      state.reviews.push(review);
      return hydrateReview(review);
    },
    listReviews: () => state.reviews.map(hydrateReview),
    listReviewsByCustomer(customerId) {
      return state.reviews.filter((item) => item.customerId === customerId);
    },
    replaceCustomerTags(customerId, tags) {
      state.tags = state.tags.filter((item) => item.customerId !== customerId);
      tags.forEach((tag) => state.tags.push({ id: id(), customerId, ...tag, createdAt: now() }));
    },
    listCustomerTags(customerId) {
      return state.tags.filter((item) => item.customerId === customerId);
    },
    ensureFollowups(appointmentId, customerId) {
      [7, 14, 30].forEach((dayOffset) => {
        const exists = state.followups.some((item) => item.appointmentId === appointmentId && item.dayOffset === dayOffset);
        if (!exists) {
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + dayOffset);
          state.followups.push({
            id: id(),
            appointmentId,
            customerId,
            dayOffset,
            dueDate: dueDate.toISOString().slice(0, 10),
            status: 'pending',
            channel: 'manual',
            note: '',
            createdAt: now(),
            updatedAt: now()
          });
        }
      });
    },
    listFollowups(status) {
      return state.followups
        .filter((item) => !status || item.status === status)
        .map((item) => ({ ...item, customer: state.customers.find((customer) => customer.id === item.customerId) }));
    },
    updateFollowup(followupId, input) {
      const followup = state.followups.find((item) => item.id === followupId);
      if (!followup) throw Object.assign(new Error('复购任务不存在'), { status: 404 });
      Object.assign(followup, input, { updatedAt: now() });
      return followup;
    },
    getDashboard(storeId) {
      const scoped = state.appointments.filter((item) => !storeId || item.storeId === storeId);
      const today = new Date().toISOString().slice(0, 10);
      const todayAppointments = scoped.filter((item) => item.appointmentTime.slice(0, 10) === today);
      const completed = scoped.filter((item) => item.status === 'completed');
      const arrived = scoped.filter((item) => ['arrived', 'completed'].includes(item.status));
      const reviews = state.reviews.filter((review) => scoped.some((appointment) => appointment.id === review.appointmentId));

      return {
        todayAppointmentCount: todayAppointments.length,
        arrivalRate: scoped.length === 0 ? 0 : round(arrived.length / scoped.length),
        completedServiceCount: completed.length,
        averageRating: reviews.length === 0 ? 0 : round(reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length),
        repurchaseRate30d: calculateRepurchaseRate(state.appointments),
        storeRanking: rankBy(scoped, 'storeId', stores),
        serviceRanking: rankBy(scoped, 'serviceId', services)
      };
    }
  };

  function hydrateAppointment(appointment) {
    return {
      ...appointment,
      customer: state.customers.find((item) => item.id === appointment.customerId),
      store: stores.find((item) => item.id === appointment.storeId),
      service: services.find((item) => item.id === appointment.serviceId),
      technician: technicians.find((item) => item.id === appointment.technicianId)
    };
  }

  function hydrateReview(review) {
    return {
      ...review,
      appointment: hydrateAppointment(state.appointments.find((item) => item.id === review.appointmentId))
    };
  }
}

function id() {
  return crypto.randomUUID();
}

function now() {
  return new Date().toISOString();
}

function round(number) {
  return Math.round(number * 100) / 100;
}

function rankBy(items, key, referenceItems) {
  const counts = items.reduce((result, item) => {
    result[item[key]] = (result[item[key]] || 0) + 1;
    return result;
  }, {});
  return Object.entries(counts)
    .map(([idValue, count]) => ({
      id: idValue,
      name: referenceItems.find((item) => item.id === idValue)?.name || idValue,
      count
    }))
    .sort((a, b) => b.count - a.count);
}

function calculateRepurchaseRate(appointments) {
  const byCustomer = appointments.reduce((result, appointment) => {
    result[appointment.customerId] = result[appointment.customerId] || [];
    result[appointment.customerId].push(appointment);
    return result;
  }, {});
  const customerGroups = Object.values(byCustomer);
  if (customerGroups.length === 0) return 0;
  const repeated = customerGroups.filter((items) => items.length >= 2).length;
  return round(repeated / customerGroups.length);
}
