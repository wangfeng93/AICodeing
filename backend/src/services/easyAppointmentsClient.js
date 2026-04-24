export function createEasyAppointmentsClient({ baseUrl, token }) {
  if (!baseUrl || !token) {
    return {
      mode: 'mock',
      async createAppointment(payload) {
        return {
          id: `mock-ea-${Date.now()}`,
          status: 'booked',
          payload
        };
      }
    };
  }

  const normalizedBaseUrl = baseUrl.replace(/\/$/, '');

  return {
    mode: 'remote',
    async createAppointment(payload) {
      const response = await fetch(`${normalizedBaseUrl}/index.php/api/v1/appointments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(mapToEasyAppointmentsPayload(payload))
      });

      if (!response.ok) {
        const text = await response.text();
        throw Object.assign(new Error(`Easy!Appointments 创建预约失败：${text}`), { status: 502 });
      }

      return response.json();
    }
  };
}

function mapToEasyAppointmentsPayload(payload) {
  return {
    start: payload.appointmentTime,
    end: addMinutes(payload.appointmentTime, 60),
    id_services: payload.serviceId,
    notes: `门店：${payload.storeId}；微信：${payload.customer.wechatId || ''}`,
    customer: {
      firstName: payload.customer.name,
      phone: payload.customer.phone
    }
  };
}

function addMinutes(isoString, minutes) {
  const date = new Date(isoString);
  date.setMinutes(date.getMinutes() + minutes);
  return date.toISOString();
}
