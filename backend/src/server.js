import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { createEasyAppointmentsClient } from './services/easyAppointmentsClient.js';
import { createMemoryRepository } from './repositories/memoryRepository.js';
import { recommendServices } from './services/recommendationService.js';
import { deriveTags } from './services/tagService.js';

const app = express();
const port = Number(process.env.PORT || 4000);
const repository = createMemoryRepository();
const eaClient = createEasyAppointmentsClient({
  baseUrl: process.env.EA_BASE_URL,
  token: process.env.EA_API_TOKEN
});

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: eaClient.mode });
});

app.get('/', (_req, res) => {
  res.type('html').send(`
    <!doctype html>
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>SPA Growth API</title>
        <style>
          body { font-family: system-ui, "Microsoft YaHei", sans-serif; margin: 40px; color: #1f2d29; }
          code { background: #eef3f0; padding: 2px 6px; border-radius: 4px; }
        </style>
      </head>
      <body>
        <h1>SPA Growth API 正在运行</h1>
        <p>健康检查：<code>/api/health</code></p>
        <p>Easy!Appointments 模式：<strong>${eaClient.mode}</strong></p>
      </body>
    </html>
  `);
});

app.get('/api/stores', (_req, res) => {
  res.json(repository.listStores());
});

app.get('/api/services', (_req, res) => {
  res.json(repository.listServices());
});

app.get('/api/technicians', (req, res) => {
  res.json(repository.listTechnicians(req.query.storeId));
});

const recommendationSchema = z.object({
  storeId: z.string(),
  painPoints: z.array(z.string()).min(1),
  budgetLevel: z.enum(['low', 'medium', 'high']),
  availableMinutes: z.number().int().min(30).max(180)
});

app.post('/api/recommendations', (req, res, next) => {
  try {
    const input = recommendationSchema.parse(req.body);
    const services = repository.listServices();
    res.json(recommendServices(input, services));
  } catch (error) {
    next(error);
  }
});

const appointmentSchema = z.object({
  customer: z.object({
    name: z.string().min(1),
    phone: z.string().min(6),
    wechatId: z.string().optional().default('')
  }),
  intake: recommendationSchema,
  serviceId: z.string(),
  appointmentTime: z.string()
});

app.post('/api/appointments', async (req, res, next) => {
  try {
    const input = appointmentSchema.parse(req.body);
    const customer = repository.upsertCustomer(input.customer);
    const intake = repository.createIntake(customer.id, input.intake);
    const recommendations = recommendServices(input.intake, repository.listServices());
    repository.saveRecommendations(intake.id, recommendations);

    const eaAppointment = await eaClient.createAppointment({
      customer,
      serviceId: input.serviceId,
      storeId: input.intake.storeId,
      appointmentTime: input.appointmentTime
    });

    const appointment = repository.createAppointment({
      customerId: customer.id,
      intakeId: intake.id,
      storeId: input.intake.storeId,
      serviceId: input.serviceId,
      appointmentTime: input.appointmentTime,
      eaAppointmentId: eaAppointment.id
    });

    repository.replaceCustomerTags(customer.id, deriveTags({
      intake: input.intake,
      appointments: repository.listAppointmentsByCustomer(customer.id),
      reviews: repository.listReviewsByCustomer(customer.id)
    }));

    res.status(201).json({ appointment, customer, eaAppointment });
  } catch (error) {
    next(error);
  }
});

app.get('/api/staff/appointments/today', (req, res) => {
  res.json(repository.listTodayAppointments(req.query.storeId));
});

app.patch('/api/staff/appointments/:id/status', (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['booked', 'arrived', 'cancelled', 'no_show', 'completed'])
    });
    const { status } = schema.parse(req.body);
    const appointment = repository.updateAppointmentStatus(req.params.id, status);

    if (status === 'completed') {
      repository.ensureFollowups(appointment.id, appointment.customerId);
      repository.replaceCustomerTags(appointment.customerId, deriveTags({
        intake: repository.getIntake(appointment.intakeId),
        appointments: repository.listAppointmentsByCustomer(appointment.customerId),
        reviews: repository.listReviewsByCustomer(appointment.customerId)
      }));
    }

    res.json(appointment);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/staff/appointments/:id/service-record', (req, res, next) => {
  try {
    const schema = z.object({
      technicianId: z.string().optional(),
      serviceId: z.string().optional(),
      staffNote: z.string().optional()
    });
    res.json(repository.updateServiceRecord(req.params.id, schema.parse(req.body)));
  } catch (error) {
    next(error);
  }
});

const reviewSchema = z.object({
  appointmentId: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional().default('')
});

app.post('/api/reviews', (req, res, next) => {
  try {
    const input = reviewSchema.parse(req.body);
    const review = repository.createReview(input);
    const appointment = repository.getAppointment(input.appointmentId);
    repository.replaceCustomerTags(appointment.customerId, deriveTags({
      intake: repository.getIntake(appointment.intakeId),
      appointments: repository.listAppointmentsByCustomer(appointment.customerId),
      reviews: repository.listReviewsByCustomer(appointment.customerId)
    }));
    res.status(201).json(review);
  } catch (error) {
    next(error);
  }
});

app.get('/api/reviews', (_req, res) => {
  res.json(repository.listReviews());
});

app.get('/api/customers/:id/tags', (req, res) => {
  res.json(repository.listCustomerTags(req.params.id));
});

app.get('/api/followups', (req, res) => {
  res.json(repository.listFollowups(req.query.status || 'pending'));
});

app.patch('/api/followups/:id', (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['pending', 'done', 'skipped']),
      note: z.string().optional()
    });
    res.json(repository.updateFollowup(req.params.id, schema.parse(req.body)));
  } catch (error) {
    next(error);
  }
});

app.get('/api/dashboard', (req, res) => {
  res.json(repository.getDashboard(req.query.storeId));
});

app.use((error, _req, res, _next) => {
  if (error instanceof z.ZodError) {
    res.status(400).json({ message: '参数格式不正确', details: error.errors });
    return;
  }
  const status = error.status || 500;
  res.status(status).json({ message: error.message || '服务异常' });
});

app.listen(port, () => {
  console.log(`SPA growth API listening on http://localhost:${port}`);
});
