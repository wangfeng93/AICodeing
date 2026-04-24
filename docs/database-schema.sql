CREATE TABLE growth_customers (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  wechat_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE growth_intakes (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES growth_customers(id),
  store_id TEXT NOT NULL,
  pain_points TEXT[] NOT NULL,
  budget_level TEXT NOT NULL,
  available_minutes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE growth_recommendations (
  id UUID PRIMARY KEY,
  intake_id UUID NOT NULL REFERENCES growth_intakes(id),
  service_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE growth_appointments (
  id UUID PRIMARY KEY,
  ea_appointment_id TEXT,
  customer_id UUID NOT NULL REFERENCES growth_customers(id),
  intake_id UUID REFERENCES growth_intakes(id),
  store_id TEXT NOT NULL,
  service_id TEXT NOT NULL,
  technician_id TEXT,
  appointment_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL,
  staff_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE growth_reviews (
  id UUID PRIMARY KEY,
  appointment_id UUID NOT NULL REFERENCES growth_appointments(id),
  customer_id UUID NOT NULL REFERENCES growth_customers(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  complaint_risk BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE growth_customer_tags (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES growth_customers(id),
  tag_type TEXT NOT NULL,
  tag_value TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, tag_type, tag_value)
);

CREATE TABLE growth_followup_tasks (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES growth_customers(id),
  appointment_id UUID NOT NULL REFERENCES growth_appointments(id),
  due_date DATE NOT NULL,
  day_offset INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  channel TEXT NOT NULL DEFAULT 'manual',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_growth_appointments_store_time ON growth_appointments(store_id, appointment_time);
CREATE INDEX idx_growth_appointments_status ON growth_appointments(status);
CREATE INDEX idx_growth_followup_due_status ON growth_followup_tasks(due_date, status);
