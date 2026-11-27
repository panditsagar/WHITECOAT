-- Run this once in Neon: open your project > SQL Editor > paste > Run.

create table if not exists assessments (
  id             bigint generated always as identity primary key,
  submission_id  text        not null unique,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  -- basic details
  doctor_name    text not null,
  speciality     text not null,
  city           text not null,
  clinic         text not null,
  phone          text not null,
  email          text not null,
  link           text,

  -- questions 1 to 10
  practice        text   not null,  -- 1
  revenue         text   not null,  -- 2
  ideal_patient   text   not null,  -- 3
  discovery       text[] not null,  -- 4 (several answers)
  active_on       text[] not null,  -- 4 (several answers)
  challenge       text   not null,  -- 5
  five_year_goal  text   not null,  -- 6
  clarity         text   not null,  -- 7
  camera          text   not null,  -- 8
  investment      text   not null,  -- 9
  timeline        text   not null   -- 10
);

create index if not exists assessments_created_at_idx on assessments (created_at desc);

-- Payments reported by Razorpay (see api/razorpay-webhook.js)
create table if not exists payments (
  payment_id       text        primary key,
  status           text        not null,            -- authorized, captured, failed
  amount           integer     not null,            -- in paise: 50000 = Rs 500
  amount_refunded  integer     not null default 0,
  email            text,
  phone            text,                            -- last 10 digits
  method           text,
  paid_at          timestamptz not null,
  updated_at       timestamptz not null default now()
);
